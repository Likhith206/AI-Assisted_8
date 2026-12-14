import { Server } from 'socket.io';
import type { ServerToClientEvents } from './noteEvents.js';

export type NoteNestIo = Server<Record<string, never>, ServerToClientEvents>;

/**
 * Creates the (not yet attached) Socket.IO server. The server only *pushes*
 * events; all writes go through the REST API so validation and persistence
 * live in a single place.
 */
export function createSocketServer(corsOrigins: string[]): NoteNestIo {
  const io: NoteNestIo = new Server({ cors: { origin: corsOrigins } });

  io.on('connection', (socket) => {
    if (process.env.NODE_ENV !== 'test') {
      console.log(`[socket] connected ${socket.id} (clients: ${io.engine.clientsCount})`);
      socket.on('disconnect', (reason) => {
        console.log(`[socket] disconnected ${socket.id} (${reason})`);
      });
    }
  });

  return io;
}
