import request from 'supertest';
import { createApp } from '../../src/app';
import { createAuthLimiter } from '../../src/container';
import AuthService from '../../src/services/auth.service';
import NoteService from '../../src/services/note.service';
import { MemoryNoteRepository, MemoryUserRepository } from './memory';

export const TEST_SETTINGS = {
  jwtSecret: 'unit-test-secret-that-is-long-enough-for-hs256',
  jwtExpiresIn: '1h',
  bcryptRounds: 4,
};

export function buildTestApp(options: { authLimit?: number } = {}) {
  const noteRepo = new MemoryNoteRepository();
  const userRepo = new MemoryUserRepository(noteRepo);
  const authService = new AuthService(userRepo, TEST_SETTINGS);
  const noteService = new NoteService(noteRepo);
  const app = createApp({ authService, noteService, authLimiter: createAuthLimiter(options.authLimit ?? 1000) });
  return { app, noteRepo, userRepo, authService, noteService };
}

export interface Session {
  token: string;
  auth: { Authorization: string };
  id: number;
}

let counter = 0;

/** Registers a throwaway user through the real route and returns its bearer token. */
export async function signUp(app: ReturnType<typeof buildTestApp>['app'], name = 'Test User'): Promise<Session> {
  counter += 1;
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name, email: `user${counter}@example.com`, password: 'correct-horse-9' });
  return { token: res.body.token, auth: { Authorization: `Bearer ${res.body.token}` }, id: res.body.user.id };
}
