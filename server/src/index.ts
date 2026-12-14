import { config } from './config.js';
import { openDatabase } from './database/db.js';
import { createNoteNestServer } from './server.js';
import { NoteService } from './services/noteService.js';

const db = openDatabase(config.dbPath);
const { httpServer, io } = createNoteNestServer({
  service: new NoteService(db),
  corsOrigins: config.corsOrigins,
  clientDist: config.serveClient ? config.clientDist : undefined,
});

httpServer.listen(config.port, config.host, () => {
  console.log(`NoteNest API listening on http://${config.host}:${config.port}`);
  console.log(`SQLite database: ${config.dbPath}`);
  if (config.serveClient) console.log('Serving the built client from client/dist');
});

function shutdown(signal: string) {
  console.log(`\n${signal} received, shutting down…`);
  // io.close() also closes the underlying HTTP server.
  void io.close(() => {
    db.close();
    process.exit(0);
  });
  // Force exit if open connections keep the server alive.
  setTimeout(() => process.exit(0), 3000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
