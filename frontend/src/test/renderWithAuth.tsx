import { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { AuthContext, AuthContextValue } from '../context/authContext';
import { ThemeProvider } from '../context/ThemeProvider';
import { ToastProvider } from '../components/ToastProvider';

interface Options {
  auth?: Partial<AuthContextValue>;
  route?: string;
  path?: string;
  // extra routes so we can check where navigation ended up
  extraRoutes?: { path: string; element: ReactElement }[];
}

export function renderWithAuth(ui: ReactElement, { auth = {}, route = '/', path = '*', extraRoutes = [] }: Options = {}) {
  const value: AuthContextValue = {
    user: null,
    loading: false,
    login: jest.fn().mockResolvedValue(undefined),
    register: jest.fn().mockResolvedValue(undefined),
    updateProfile: jest.fn().mockResolvedValue(undefined),
    logout: jest.fn().mockResolvedValue(undefined),
    ...auth,
  };

  const utils = render(
    <ThemeProvider>
      <ToastProvider>
        <AuthContext.Provider value={value}>
          <MemoryRouter initialEntries={[route]}>
            <Routes>
              <Route path={path} element={ui} />
              {extraRoutes.map((r) => (
                <Route key={r.path} path={r.path} element={r.element} />
              ))}
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      </ToastProvider>
    </ThemeProvider>,
  );

  return { ...utils, auth: value };
}

export const testUser = { id: 1, name: 'Ayesha Khan', email: 'ayesha@test.com', createdAt: '2026-01-10T10:00:00.000Z' };
