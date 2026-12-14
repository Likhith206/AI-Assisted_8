import type { Note } from './note';

/** Mirrors server/src/sockets/noteEvents.ts. */
export interface ServerToClientEvents {
  'note:created': (payload: { note: Note; sourceClientId: string | null }) => void;
  'note:updated': (payload: { note: Note; sourceClientId: string | null }) => void;
  'note:deleted': (payload: { id: string; sourceClientId: string | null }) => void;
}

export type ConnectionState = 'connecting' | 'connected' | 'disconnected';
