import { createServer } from 'node:http';
import { createApp } from './app.js';
import type { NoteService } from './services/noteService.js';
import { createSocketNoteEvents } from './sockets/noteEvents.js';
import { createSocketServer } from './sockets/socketServer.js';

export interface NoteNestServerOptions {
  service: NoteService;
  corsOrigins?: string[];
  clientDist?: string;
}

/**
 * Wires Express and Socket.IO onto one HTTP server (one port).
 *
 * Order matters: the HTTP server must be created *with* the Express handler
 * before Socket.IO attaches, because Socket.IO intercepts its own
 * `/socket.io/` requests by wrapping the listeners that already exist. If
 * Express were added afterwards, its 404 handler would also answer Socket.IO's
 * long-polling handshake.
 */
export function createNoteNestServer({ service, corsOrigins = [], clientDist }: NoteNestServerOptions) {
  const io = createSocketServer(corsOrigins);
  const app = createApp({ service, events: createSocketNoteEvents(io), corsOrigins, clientDist });
  const httpServer = createServer(app);
  io.attach(httpServer);
  return { httpServer, io, app };
}
