import { existsSync } from 'node:fs';
import { join } from 'node:path';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createNotesRouter } from './routes/notes.js';
import type { NoteService } from './services/noteService.js';
import type { NoteEvents } from './sockets/noteEvents.js';

export interface AppOptions {
  service: NoteService;
  events: NoteEvents;
  /** Origins allowed to call the API directly (the Vite dev server proxies, so this is a fallback). */
  corsOrigins?: string[];
  /** Absolute path to client/dist. When set and present, the built SPA is served too. */
  clientDist?: string;
}

/**
 * Builds the Express application without starting a server, so tests can
 * drive it with supertest and index.ts can attach Socket.IO to it.
 */
export function createApp({ service, events, corsOrigins = [], clientDist }: AppOptions): Express {
  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          // Markdown images may point at any https host; everything else stays same-origin.
          'img-src': ["'self'", 'data:', 'https:'],
        },
      },
    }),
  );
  app.use(cors({ origin: corsOrigins }));
  app.use(express.json({ limit: '1mb' }));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/notes', createNotesRouter(service, events));

  if (clientDist && existsSync(join(clientDist, 'index.html'))) {
    app.use(express.static(clientDist));
    // Single-page app fallback: any other GET returns index.html.
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(join(clientDist, 'index.html'));
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
