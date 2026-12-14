import { createApp } from '../src/app.js';
import { openDatabase } from '../src/database/db.js';
import { NoteService } from '../src/services/noteService.js';
import type { NoteEvents } from '../src/sockets/noteEvents.js';

export type RecordedEvent =
  | { type: 'created' | 'updated'; id: string; sourceClientId: string | null }
  | { type: 'deleted'; id: string; sourceClientId: string | null };

/** A NoteEvents implementation that records what would have been broadcast. */
export function recordingEvents() {
  const log: RecordedEvent[] = [];
  const events: NoteEvents = {
    created: (note, sourceClientId) => log.push({ type: 'created', id: note.id, sourceClientId }),
    updated: (note, sourceClientId) => log.push({ type: 'updated', id: note.id, sourceClientId }),
    deleted: (id, sourceClientId) => log.push({ type: 'deleted', id, sourceClientId }),
  };
  return { events, log };
}

/** A fresh app backed by its own in-memory database. */
export function setupTestApp(dbPath = ':memory:') {
  const db = openDatabase(dbPath);
  const service = new NoteService(db);
  const { events, log } = recordingEvents();
  const app = createApp({ service, events });
  return { app, db, service, eventLog: log };
}
