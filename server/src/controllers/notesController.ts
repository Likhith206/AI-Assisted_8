import type { Request, RequestHandler } from 'express';
import { HttpError } from '../middleware/httpError.js';
import type { NoteService } from '../services/noteService.js';
import type { NoteEvents } from '../sockets/noteEvents.js';
import { createNoteSchema, listQuerySchema, updateNoteSchema } from '../validation/noteSchemas.js';

/** The tab that made the request, used to label real-time events. */
function sourceClientId(req: Request): string | null {
  const id = req.get('x-client-id');
  return id && /^[\w-]{1,64}$/.test(id) ? id : null;
}

function noteId(req: Request): string {
  return String(req.params.id);
}

/**
 * HTTP handlers. Each one validates input (Zod errors bubble to the central
 * error handler as 400s), calls the service, and only *after* the database
 * write has succeeded broadcasts the change to connected clients.
 */
export function createNotesController(service: NoteService, events: NoteEvents) {
  const list: RequestHandler = (req, res) => {
    const query = listQuerySchema.parse(req.query);
    res.json(service.list({ q: query.q, tags: query.tag, pinned: query.pinned, sort: query.sort }));
  };

  const getOne: RequestHandler = (req, res) => {
    const note = service.get(noteId(req));
    if (!note) throw HttpError.notFound('Note not found');
    res.json(note);
  };

  const create: RequestHandler = (req, res) => {
    const input = createNoteSchema.parse(req.body);
    const note = service.create(input);
    events.created(note, sourceClientId(req));
    res.status(201).location(`/notes/${note.id}`).json(note);
  };

  const update: RequestHandler = (req, res) => {
    const changes = updateNoteSchema.parse(req.body);
    const note = service.update(noteId(req), changes);
    if (!note) throw HttpError.notFound('Note not found');
    events.updated(note, sourceClientId(req));
    res.json(note);
  };

  const remove: RequestHandler = (req, res) => {
    const id = noteId(req);
    if (!service.delete(id)) throw HttpError.notFound('Note not found');
    events.deleted(id, sourceClientId(req));
    res.status(204).end();
  };

  return { list, getOne, create, update, remove };
}
