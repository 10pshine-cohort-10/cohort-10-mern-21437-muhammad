import type { NextFunction, Request, Response } from 'express';
import type AuthService from '../services/auth.service';
import AppError from '../utils/AppError';

const BEARER_PREFIX = 'Bearer ';

export function createAuthenticate(authService: Pick<AuthService, 'authenticate'>) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const header = req.headers.authorization;
      if (!header || !header.startsWith(BEARER_PREFIX)) {
        throw AppError.unauthorized();
      }
      req.user = await authService.authenticate(header.slice(BEARER_PREFIX.length).trim());
      next();
    } catch (err) {
      next(err);
    }
  };
}
