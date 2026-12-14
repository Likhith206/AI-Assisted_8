import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { Note } from '../src/types/note.js';
import { setupTestApp } from './helpers.js';

let ctx: ReturnType<typeof setupTestApp>;

beforeEach(() => {
  ctx = setupTestApp();
});

async function createNote(body: Record<string, unknown>): Promise<Note> {
  const res = await request(ctx.app).post('/notes').send(body).expect(201);
  return res.body as Note;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('POST /notes', () => {
  it('creates a note with a valid title and fills in defaults', async () => {
    const res = await request(ctx.app).post('/notes').send({ title: 'Groceries' }).expect(201);

    expect(res.body).toMatchObject({
      title: 'Groceries',
      content: '',
      tags: [],
      colour: 'default',
      pinned: false,
    });
    expect(res.body.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(res.body.createdAt).toBe(res.body.updatedAt);
    expect(new Date(res.body.createdAt).toISOString()).toBe(res.body.createdAt);
    expect(res.headers.location).toBe(`/notes/${res.body.id}`);
  });

  it('generates unique ids', async () => {
    const a = await createNote({ title: 'A' });
    const b = await createNote({ title: 'B' });
    expect(a.id).not.toBe(b.id);
  });

  it('rejects a missing title with 400', async () => {
    const res = await request(ctx.app).post('/notes').send({ content: 'no title' }).expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.message).toBe('Title is required');
    expect(res.body.error.details[0].field).toBe('title');
  });

  it('rejects an empty or whitespace-only title with 400', async () => {
    await request(ctx.app).post('/notes').send({ title: '' }).expect(400);
    await request(ctx.app).post('/notes').send({ title: '    ' }).expect(400);
  });

  it('trims the title', async () => {
    const note = await createNote({ title: '  Spaced  ' });
    expect(note.title).toBe('Spaced');
  });

  it('accepts multiple tags and normalises / de-duplicates them', async () => {
    const note = await createNote({ title: 'Tagged', tags: ['Work', ' urgent ', '#work', 'Ideas'] });
    expect(note.tags).toEqual(['work', 'urgent', 'ideas']);
  });

  it('rejects invalid tags', async () => {
    await request(ctx.app).post('/notes').send({ title: 'x', tags: 'work' }).expect(400);
    await request(ctx.app).post('/notes').send({ title: 'x', tags: [''] }).expect(400);
    await request(ctx.app).post('/notes').send({ title: 'x', tags: [42] }).expect(400);
    await request(ctx.app).post('/notes').send({ title: 'x', tags: ['a,b'] }).expect(400);
    const tooMany = Array.from({ length: 21 }, (_, i) => `t${i}`);
    await request(ctx.app).post('/notes').send({ title: 'x', tags: tooMany }).expect(400);
  });

  it('only accepts predefined colours', async () => {
    const note = await createNote({ title: 'Sky', colour: 'sky' });
    expect(note.colour).toBe('sky');
    const res = await request(ctx.app).post('/notes').send({ title: 'x', colour: '#ff0000' }).expect(400);
    expect(res.body.error.details[0].field).toBe('colour');
  });

  it('rejects wrong field types', async () => {
    await request(ctx.app).post('/notes').send({ title: 123 }).expect(400);
    await request(ctx.app).post('/notes').send({ title: 'x', content: 5 }).expect(400);
    await request(ctx.app).post('/notes').send({ title: 'x', pinned: 'yes' }).expect(400);
  });

  it('rejects unknown fields such as a client-supplied id or createdAt', async () => {
    await request(ctx.app).post('/notes').send({ title: 'x', id: 'mine' }).expect(400);
    await request(ctx.app).post('/notes').send({ title: 'x', createdAt: '2000-01-01' }).expect(400);
  });

  it('returns 400 (not a crash) for malformed JSON', async () => {
    const res = await request(ctx.app)
      .post('/notes')
      .set('Content-Type', 'application/json')
      .send('{"title": "broken"')
      .expect(400);
    expect(res.body.error.message).toBe('Request body is not valid JSON');
  });

  it('returns 400 for non-object bodies and missing bodies', async () => {
    await request(ctx.app).post('/notes').send([{ title: 'array' }]).expect(400);
    await request(ctx.app).post('/notes').set('Content-Type', 'application/json').send('"just a string"').expect(400);
    await request(ctx.app).post('/notes').expect(400);
    await request(ctx.app).post('/notes').set('Content-Type', 'text/plain').send('title=hi').expect(400);
  });

  it('returns 413 for oversized bodies', async () => {
    const res = await request(ctx.app)
      .post('/notes')
      .send({ title: 'big', content: 'x'.repeat(1_100_000) })
      .expect(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('stores unsafe HTML verbatim (it is neutralised at render time, not mangled in storage)', async () => {
    const payload = '<script>alert(1)</script><img src=x onerror=alert(1)>';
    const note = await createNote({ title: '<b>xss</b>', content: payload });
    const res = await request(ctx.app).get(`/notes/${note.id}`).expect(200);
    expect(res.body.content).toBe(payload);
    expect(res.headers['content-type']).toMatch(/application\/json/);
  });
});

describe('GET /notes', () => {
  it('returns an empty array when there are no notes', async () => {
    const res = await request(ctx.app).get('/notes').expect(200);
    expect(res.body).toEqual([]);
  });

  it('returns pinned notes first, then most recently updated', async () => {
    const a = await createNote({ title: 'A' });
    await sleep(5);
    const b = await createNote({ title: 'B', pinned: true });
    await sleep(5);
    const c = await createNote({ title: 'C' });

    const res = await request(ctx.app).get('/notes').expect(200);
    expect(res.body.map((n: Note) => n.id)).toEqual([b.id, c.id, a.id]);
  });

  it('searches title and content, case-insensitively, requiring every word', async () => {
    await createNote({ title: 'Team meeting', content: 'Discuss roadmap' });
    await createNote({ title: 'Shopping', content: 'Buy milk for the MEETING' });
    await createNote({ title: 'Unrelated' });

    const byWord = await request(ctx.app).get('/notes').query({ q: 'meeting' }).expect(200);
    expect(byWord.body).toHaveLength(2);

    const byTwoWords = await request(ctx.app).get('/notes').query({ q: 'meeting roadmap' }).expect(200);
    expect(byTwoWords.body.map((n: Note) => n.title)).toEqual(['Team meeting']);
  });

  it('treats LIKE wildcards in search literally', async () => {
    await createNote({ title: '100% done' });
    await createNote({ title: '1000 things' });
    const res = await request(ctx.app).get('/notes').query({ q: '100%' }).expect(200);
    expect(res.body.map((n: Note) => n.title)).toEqual(['100% done']);
  });

  it('filters by one or several tags (notes must have all of them)', async () => {
    await createNote({ title: 'One', tags: ['work'] });
    await createNote({ title: 'Two', tags: ['work', 'urgent'] });
    await createNote({ title: 'Three', tags: ['home'] });

    const work = await request(ctx.app).get('/notes').query({ tag: 'work' }).expect(200);
    expect(work.body).toHaveLength(2);

    const both = await request(ctx.app).get('/notes?tag=work&tag=urgent').expect(200);
    expect(both.body.map((n: Note) => n.title)).toEqual(['Two']);

    const comma = await request(ctx.app).get('/notes').query({ tag: 'Work,URGENT' }).expect(200);
    expect(comma.body.map((n: Note) => n.title)).toEqual(['Two']);
  });

  it('filters pinned notes and combines filters', async () => {
    await createNote({ title: 'Pinned work', tags: ['work'], pinned: true });
    await createNote({ title: 'Pinned home', tags: ['home'], pinned: true });
    await createNote({ title: 'Loose work', tags: ['work'] });

    const pinned = await request(ctx.app).get('/notes').query({ pinned: 'true' }).expect(200);
    expect(pinned.body).toHaveLength(2);

    const combined = await request(ctx.app).get('/notes').query({ pinned: 'true', tag: 'work', q: 'pinned' }).expect(200);
    expect(combined.body.map((n: Note) => n.title)).toEqual(['Pinned work']);
  });

  it('supports sorting oldest first and by title', async () => {
    await createNote({ title: 'b first' });
    await sleep(5);
    await createNote({ title: 'a second' });

    const oldest = await request(ctx.app).get('/notes').query({ sort: 'created-asc' }).expect(200);
    expect(oldest.body.map((n: Note) => n.title)).toEqual(['b first', 'a second']);

    const byTitle = await request(ctx.app).get('/notes').query({ sort: 'title-asc' }).expect(200);
    expect(byTitle.body.map((n: Note) => n.title)).toEqual(['a second', 'b first']);
  });

  it('rejects invalid query parameters', async () => {
    await request(ctx.app).get('/notes').query({ sort: 'random' }).expect(400);
    await request(ctx.app).get('/notes').query({ pinned: 'maybe' }).expect(400);
  });
});

describe('GET /notes/:id', () => {
  it('returns a single note', async () => {
    const note = await createNote({ title: 'Find me', tags: ['x'] });
    const res = await request(ctx.app).get(`/notes/${note.id}`).expect(200);
    expect(res.body).toEqual(note);
  });

  it('returns 404 for an unknown id', async () => {
    const res = await request(ctx.app).get('/notes/does-not-exist').expect(404);
    expect(res.body.error).toEqual({ message: 'Note not found', code: 'NOT_FOUND' });
  });
});

describe('PUT /notes/:id', () => {
  it('updates fields, preserves createdAt and bumps updatedAt', async () => {
    const note = await createNote({ title: 'Draft', content: 'v1', tags: ['a'] });
    await sleep(5);

    const res = await request(ctx.app)
      .put(`/notes/${note.id}`)
      .send({ title: 'Final', content: 'v2', tags: ['b', 'c'], colour: 'violet' })
      .expect(200);

    expect(res.body).toMatchObject({ id: note.id, title: 'Final', content: 'v2', tags: ['b', 'c'], colour: 'violet' });
    expect(res.body.createdAt).toBe(note.createdAt);
    expect(Date.parse(res.body.updatedAt)).toBeGreaterThan(Date.parse(note.updatedAt));

    // and it really was persisted
    const fetched = await request(ctx.app).get(`/notes/${note.id}`).expect(200);
    expect(fetched.body).toEqual(res.body);
  });

  it('supports partial updates such as pinning and unpinning', async () => {
    const note = await createNote({ title: 'Pin me', content: 'keep' });

    const pinned = await request(ctx.app).put(`/notes/${note.id}`).send({ pinned: true }).expect(200);
    expect(pinned.body).toMatchObject({ pinned: true, title: 'Pin me', content: 'keep' });

    const unpinned = await request(ctx.app).put(`/notes/${note.id}`).send({ pinned: false }).expect(200);
    expect(unpinned.body.pinned).toBe(false);
  });

  it('keeps updatedAt strictly increasing even for rapid edits', async () => {
    const note = await createNote({ title: 'Fast' });
    const first = await request(ctx.app).put(`/notes/${note.id}`).send({ content: '1' });
    const second = await request(ctx.app).put(`/notes/${note.id}`).send({ content: '2' });
    expect(Date.parse(second.body.updatedAt)).toBeGreaterThan(Date.parse(first.body.updatedAt));
  });

  it('validates incoming data', async () => {
    const note = await createNote({ title: 'Valid' });
    await request(ctx.app).put(`/notes/${note.id}`).send({ title: '' }).expect(400);
    await request(ctx.app).put(`/notes/${note.id}`).send({ title: '   ' }).expect(400);
    await request(ctx.app).put(`/notes/${note.id}`).send({ colour: 'neon' }).expect(400);
    await request(ctx.app).put(`/notes/${note.id}`).send({ createdAt: '1999-01-01T00:00:00.000Z' }).expect(400);
    const empty = await request(ctx.app).put(`/notes/${note.id}`).send({}).expect(400);
    expect(empty.body.error.message).toBe('Provide at least one field to update');

    const unchanged = await request(ctx.app).get(`/notes/${note.id}`).expect(200);
    expect(unchanged.body).toEqual(note);
  });

  it('returns 404 for an unknown id', async () => {
    await request(ctx.app).put('/notes/nope').send({ title: 'x' }).expect(404);
  });
});

describe('DELETE /notes/:id', () => {
  it('deletes an existing note', async () => {
    const note = await createNote({ title: 'Bye' });
    await request(ctx.app).delete(`/notes/${note.id}`).expect(204);
    await request(ctx.app).get(`/notes/${note.id}`).expect(404);
  });

  it('returns 404 when deleting a nonexistent note', async () => {
    const res = await request(ctx.app).delete('/notes/ghost').expect(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('returns 404 when deleting the same note twice', async () => {
    const note = await createNote({ title: 'Once' });
    await request(ctx.app).delete(`/notes/${note.id}`).expect(204);
    await request(ctx.app).delete(`/notes/${note.id}`).expect(404);
  });
});

describe('real-time events', () => {
  it('fires events only after successful writes, tagged with the source tab', async () => {
    await request(ctx.app).post('/notes').send({ title: '' }).expect(400);
    await request(ctx.app).delete('/notes/missing').expect(404);
    expect(ctx.eventLog).toEqual([]);

    const res = await request(ctx.app).post('/notes').set('X-Client-Id', 'tab-a').send({ title: 'Live' }).expect(201);
    const id = res.body.id as string;
    await request(ctx.app).put(`/notes/${id}`).set('X-Client-Id', 'tab-b').send({ pinned: true }).expect(200);
    await request(ctx.app).put(`/notes/${id}`).send({ title: '' }).expect(400);
    await request(ctx.app).delete(`/notes/${id}`).set('X-Client-Id', 'bad id with spaces!').expect(204);

    expect(ctx.eventLog).toEqual([
      { type: 'created', id, sourceClientId: 'tab-a' },
      { type: 'updated', id, sourceClientId: 'tab-b' },
      { type: 'deleted', id, sourceClientId: null },
    ]);
  });
});

describe('misc', () => {
  it('exposes a health check', async () => {
    await request(ctx.app).get('/health').expect(200, { status: 'ok' });
  });

  it('returns JSON 404 for unknown routes', async () => {
    const res = await request(ctx.app).get('/nope').expect(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});

describe('persistence', () => {
  const dir = mkdtempSync(join(tmpdir(), 'notenest-test-'));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it('keeps notes after the database is closed and reopened (like a server restart)', async () => {
    const file = join(dir, 'persist.db');

    const first = setupTestApp(file);
    const created = await request(first.app).post('/notes').send({ title: 'Survivor', tags: ['keep'], pinned: true });
    first.db.close();

    const second = setupTestApp(file);
    const res = await request(second.app).get('/notes').expect(200);
    expect(res.body).toEqual([created.body]);
    second.db.close();
  });
});
