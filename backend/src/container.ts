import { rateLimit } from 'express-rate-limit';
import env from './config/env';
import { getPool } from './config/db';
import AuthService from './services/auth.service';
import NoteService from './services/note.service';
import MysqlUserRepository from './repositories/user.repository';
import MysqlNoteRepository from './repositories/note.repository';
import AppError from './utils/AppError';
import type { ApiDeps } from './routes';

const AUTH_WINDOW_MS = 15 * 60 * 1000;

/** Login and signup are the endpoints worth brute forcing, so they get their own, tighter limit. */
export function createAuthLimiter(max: number = env.authRateLimitMax) {
  return rateLimit({
    windowMs: AUTH_WINDOW_MS,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, _res, next) => next(new AppError('Too many attempts, please try again in a few minutes', 429)),
  });
}

/** Wires the real MySQL-backed services. Tests build their own deps instead. */
export function createDefaultDeps(): ApiDeps {
  const pool = getPool();
  return {
    authService: new AuthService(new MysqlUserRepository(pool), {
      jwtSecret: env.jwtSecret,
      jwtExpiresIn: env.jwtExpiresIn,
      bcryptRounds: env.bcryptRounds,
    }),
    noteService: new NoteService(new MysqlNoteRepository(pool)),
    authLimiter: createAuthLimiter(),
  };
}
