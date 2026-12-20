import type { Request, Response } from 'express';
import type AuthService from '../services/auth.service';
import type { LoginInput, ProfileInput, RegisterInput } from '../validation/schemas';
import AppError from '../utils/AppError';

export function createAuthController(authService: AuthService) {
  return {
    async register(req: Request, res: Response): Promise<void> {
      const result = await authService.register(req.body as RegisterInput);
      res.status(201).json(result);
    },

    async login(req: Request, res: Response): Promise<void> {
      const result = await authService.login(req.body as LoginInput);
      res.status(200).json(result);
    },

    async me(req: Request, res: Response): Promise<void> {
      if (!req.user) throw AppError.unauthorized();
      res.status(200).json(await authService.getProfile(req.user.id));
    },

    async updateMe(req: Request, res: Response): Promise<void> {
      if (!req.user) throw AppError.unauthorized();
      res.status(200).json({ user: await authService.updateProfile(req.user.id, req.body as ProfileInput) });
    },

    async logout(req: Request, res: Response): Promise<void> {
      if (!req.user) throw AppError.unauthorized();
      await authService.logout(req.user.id);
      res.status(204).end();
    },
  };
}
