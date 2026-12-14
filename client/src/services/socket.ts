import { io, type Socket } from 'socket.io-client';
import type { ServerToClientEvents } from '../types/events';
import { API_URL } from './api';

export type NotesSocket = Socket<ServerToClientEvents>;

/**
 * Opens the Socket.IO connection. Socket.IO reconnects automatically with
 * exponential back-off; the useNotes hook re-fetches everything after a
 * reconnect so nothing missed while offline is lost.
 */
export function createNotesSocket(): NotesSocket {
  return io(API_URL || undefined, {
    reconnectionDelay: 500,
    reconnectionDelayMax: 5000,
  });
}
