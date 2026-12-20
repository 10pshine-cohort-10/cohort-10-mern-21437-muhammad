import { Router } from 'express';
import type { RequestHandler } from 'express';
import healthRoutes from './health.routes';
import { createAuthRouter } from './auth.routes';
import { createNoteRouter, createTagRouter } from './note.routes';
import { createAuthController } from '../controllers/auth.controller';
import { createNoteController } from '../controllers/note.controller';
import { createAuthenticate } from '../middleware/authenticate';
import type AuthService from '../services/auth.service';
import type NoteService from '../services/note.service';

export interface ApiDeps {
  authService: AuthService;
  noteService: NoteService;
  authLimiter: RequestHandler;
}

export function createApiRouter({ authService, noteService, authLimiter }: ApiDeps): Router {
  const router = Router();
  const authenticate = createAuthenticate(authService);
  const noteController = createNoteController(noteService);

  router.use('/health', healthRoutes);
  router.use(
    '/auth',
    createAuthRouter({ controller: createAuthController(authService), authenticate, limiter: authLimiter }),
  );
  router.use('/notes', createNoteRouter({ controller: noteController, authenticate }));
  router.use('/tags', createTagRouter({ controller: noteController, authenticate }));

  return router;
}
