import { Router } from 'express';
import type { RequestHandler } from 'express';
import type { createAuthController } from '../controllers/auth.controller';
import validate from '../middleware/validate';
import asyncHandler from '../utils/asyncHandler';
import { loginSchema, profileSchema, registerSchema } from '../validation/schemas';

interface AuthRouterDeps {
  controller: ReturnType<typeof createAuthController>;
  authenticate: RequestHandler;
  limiter: RequestHandler;
}

export function createAuthRouter({ controller, authenticate, limiter }: AuthRouterDeps): Router {
  const router = Router();

  router.post('/register', limiter, validate(registerSchema), asyncHandler(controller.register));
  router.post('/login', limiter, validate(loginSchema), asyncHandler(controller.login));
  router.get('/me', authenticate, asyncHandler(controller.me));
  router.put('/me', authenticate, validate(profileSchema), asyncHandler(controller.updateMe));
  router.post('/logout', authenticate, asyncHandler(controller.logout));

  return router;
}
