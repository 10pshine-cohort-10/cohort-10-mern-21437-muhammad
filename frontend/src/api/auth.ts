import { apiRequest } from './client';
import { ProfileStats, User } from '../types';

interface AuthResponse {
  user: User;
  token: string;
}

export const authApi = {
  login: (email: string, password: string) =>
    apiRequest<AuthResponse>('/auth/login', { method: 'POST', body: { email, password } }),

  register: (name: string, email: string, password: string) =>
    apiRequest<AuthResponse>('/auth/register', { method: 'POST', body: { name, email, password } }),

  me: () => apiRequest<{ user: User; stats: ProfileStats }>('/auth/me'),

  logout: () => apiRequest<void>('/auth/logout', { method: 'POST' }),
};
