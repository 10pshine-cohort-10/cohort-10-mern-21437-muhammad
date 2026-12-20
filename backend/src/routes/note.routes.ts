import express, { Router } from 'express';
import type { RequestHandler } from 'express';
import type { createNoteController } from '../controllers/note.controller';
import validate from '../middleware/validate';
import asyncHandler from '../utils/asyncHandler';
import {
  exportQuerySchema,
  importFileQuerySchema,
  importSchema,
  listQuerySchema,
  noteIdParamSchema,
  noteSchema,
} from '../validation/schemas';

const IMPORT_FILE_LIMIT = '5mb';

interface NoteRouterDeps {
  controller: ReturnType<typeof createNoteController>;
  authenticate: RequestHandler;
}

export function createNoteRouter({ controller, authenticate }: NoteRouterDeps): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/', validate(listQuerySchema, 'query'), asyncHandler(controller.list));
  router.post('/', validate(noteSchema), asyncHandler(controller.create));

  // fixed paths go before /:id, otherwise "export" would be read as an id
  router.get('/export', validate(exportQuerySchema, 'query'), asyncHandler(controller.export));
  router.post('/import', validate(importSchema), asyncHandler(controller.import));
  // CSV / Word files arrive as the raw request body, whatever their content type
  router.post(
    '/import/file',
    express.raw({ type: () => true, limit: IMPORT_FILE_LIMIT }),
    validate(importFileQuerySchema, 'query'),
    asyncHandler(controller.importFile),
  );

  router.get('/:id', validate(noteIdParamSchema, 'params'), asyncHandler(controller.get));
  router.put('/:id', validate(noteIdParamSchema, 'params'), validate(noteSchema), asyncHandler(controller.update));
  router.delete('/:id', validate(noteIdParamSchema, 'params'), asyncHandler(controller.remove));

  return router;
}

export function createTagRouter({ controller, authenticate }: NoteRouterDeps): Router {
  const router = Router();
  router.get('/', authenticate, asyncHandler(controller.tags));
  return router;
}
