import { Router } from 'express';
import { createNotesController } from '../controllers/notesController.js';
import type { NoteService } from '../services/noteService.js';
import type { NoteEvents } from '../sockets/noteEvents.js';

export function createNotesRouter(service: NoteService, events: NoteEvents): Router {
  const controller = createNotesController(service, events);
  const router = Router();

  router.get('/', controller.list);
  router.post('/', controller.create);
  router.get('/:id', controller.getOne);
  router.put('/:id', controller.update);
  router.delete('/:id', controller.remove);

  return router;
}
