import type { Server } from 'socket.io';
import type { Note } from '../types/note.js';

type IoServer = Server<Record<string, never>, ServerToClientEvents>;

/** Event names shared with the client (client/src/types/events.ts). */
export const NOTE_EVENTS = {
  created: 'note:created',
  updated: 'note:updated',
  deleted: 'note:deleted',
} as const;

/**
 * `sourceClientId` identifies the browser tab that made the change (sent by the
 * client in the X-Client-Id header). Every tab applies the event, but only
 * *other* tabs show a "changed in another tab" toast.
 */
export interface NoteEventPayloads {
  [NOTE_EVENTS.created]: { note: Note; sourceClientId: string | null };
  [NOTE_EVENTS.updated]: { note: Note; sourceClientId: string | null };
  [NOTE_EVENTS.deleted]: { id: string; sourceClientId: string | null };
}

export interface ServerToClientEvents {
  [NOTE_EVENTS.created]: (payload: NoteEventPayloads['note:created']) => void;
  [NOTE_EVENTS.updated]: (payload: NoteEventPayloads['note:updated']) => void;
  [NOTE_EVENTS.deleted]: (payload: NoteEventPayloads['note:deleted']) => void;
}

/** What the HTTP layer needs in order to announce changes. */
export interface NoteEvents {
  created(note: Note, sourceClientId: string | null): void;
  updated(note: Note, sourceClientId: string | null): void;
  deleted(id: string, sourceClientId: string | null): void;
}

/** Broadcasts every change to all connected sockets (including the originating tab). */
export function createSocketNoteEvents(io: IoServer): NoteEvents {
  return {
    created: (note, sourceClientId) => io.emit(NOTE_EVENTS.created, { note, sourceClientId }),
    updated: (note, sourceClientId) => io.emit(NOTE_EVENTS.updated, { note, sourceClientId }),
    deleted: (id, sourceClientId) => io.emit(NOTE_EVENTS.deleted, { id, sourceClientId }),
  };
}

/** No-op implementation, handy for scripts or tests that don't care about events. */
export const silentNoteEvents: NoteEvents = {
  created: () => {},
  updated: () => {},
  deleted: () => {},
};
