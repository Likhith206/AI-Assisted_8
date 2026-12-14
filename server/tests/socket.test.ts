import type { Server as HttpServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { io as connect, type Socket } from 'socket.io-client';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDatabase } from '../src/database/db.js';
import { createNoteNestServer } from '../src/server.js';
import { NoteService } from '../src/services/noteService.js';
import { NOTE_EVENTS } from '../src/sockets/noteEvents.js';
import type { NoteNestIo } from '../src/sockets/socketServer.js';

/**
 * End-to-end real-time test using the exact production wiring
 * (createNoteNestServer) and socket.io-client connections standing in for
 * "Tab A" and "Tab B".
 */
let httpServer: HttpServer;
let io: NoteNestIo;
let url: string;
const sockets: Socket[] = [];

beforeEach(async () => {
  ({ httpServer, io } = createNoteNestServer({ service: new NoteService(openDatabase(':memory:')) }));
  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${(httpServer.address() as AddressInfo).port}`;
});

afterEach(async () => {
  sockets.splice(0).forEach((s) => s.disconnect());
  await io.close();
});

/** Default transports = HTTP long-polling handshake, then upgrade to WebSocket (what browsers do). */
async function openTab(transports?: string[]): Promise<Socket> {
  const socket = connect(url, { forceNew: true, ...(transports ? { transports } : {}) });
  sockets.push(socket);
  await new Promise<void>((resolve, reject) => {
    socket.once('connect', resolve);
    socket.once('connect_error', reject);
  });
  return socket;
}

function nextEvent<T>(socket: Socket, event: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${event}`)), 3000);
    socket.once(event, (payload: T) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

describe('Socket.IO synchronisation', () => {
  it('accepts the HTTP long-polling handshake alongside the Express routes', async () => {
    const res = await request(url).get('/socket.io/').query({ EIO: '4', transport: 'polling' }).expect(200);
    expect(res.text).toContain('"sid"');
    await request(url).get('/notes').expect(200);
  });

  it.each([
    ['polling + upgrade', undefined],
    ['websocket only', ['websocket']],
  ])('broadcasts create, update and delete to every connected tab (%s)', async (_label, transports) => {
    const tabA = await openTab(transports);
    const tabB = await openTab(transports);

    // 1. Tab A creates a note -> Tab B receives it.
    const createdInB = nextEvent<{ note: { id: string; title: string }; sourceClientId: string }>(tabB, NOTE_EVENTS.created);
    const createdInA = nextEvent(tabA, NOTE_EVENTS.created);
    const created = await request(url).post('/notes').set('X-Client-Id', 'tab-a').send({ title: 'Shared' }).expect(201);
    const payload = await createdInB;
    expect(payload.note).toEqual(created.body);
    expect(payload.sourceClientId).toBe('tab-a');
    await createdInA; // the originating tab also hears it (the client de-duplicates by id)

    // 2. Tab B edits it -> Tab A receives the update.
    const updatedInA = nextEvent<{ note: { title: string } }>(tabA, NOTE_EVENTS.updated);
    await request(url).put(`/notes/${created.body.id}`).set('X-Client-Id', 'tab-b').send({ title: 'Edited in B' }).expect(200);
    expect((await updatedInA).note.title).toBe('Edited in B');

    // 3. Tab A deletes it -> Tab B is told to remove it.
    const deletedInB = nextEvent<{ id: string }>(tabB, NOTE_EVENTS.deleted);
    await request(url).delete(`/notes/${created.body.id}`).set('X-Client-Id', 'tab-a').expect(204);
    expect((await deletedInB).id).toBe(created.body.id);
  });

  it('a tab that reconnects receives events again', async () => {
    const tab = await openTab();
    tab.disconnect();
    tab.connect();
    await new Promise<void>((resolve) => tab.once('connect', resolve));

    const created = nextEvent<{ note: { title: string } }>(tab, NOTE_EVENTS.created);
    await request(url).post('/notes').send({ title: 'After reconnect' }).expect(201);
    expect((await created).note.title).toBe('After reconnect');
  });

  it('does not broadcast anything when a request fails', async () => {
    const tab = await openTab();
    let received = 0;
    tab.onAny(() => received++);

    await request(url).post('/notes').send({ title: '' }).expect(400);
    await request(url).put('/notes/missing').send({ title: 'x' }).expect(404);
    await request(url).delete('/notes/missing').expect(404);
    await new Promise((r) => setTimeout(r, 100));

    expect(received).toBe(0);
  });
});
