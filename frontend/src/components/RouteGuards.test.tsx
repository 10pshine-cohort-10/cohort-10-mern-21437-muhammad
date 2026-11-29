import { screen } from '@testing-library/react';
import { GuestRoute, ProtectedRoute } from './RouteGuards';
import { renderWithAuth, testUser } from '../test/renderWithAuth';

describe('ProtectedRoute', () => {
  it('sends logged out users to /login', () => {
    renderWithAuth(
      <ProtectedRoute>
        <p>secret</p>
      </ProtectedRoute>,
      { path: '/', extraRoutes: [{ path: '/login', element: <p>login page</p> }] },
    );
    expect(screen.getByText('login page')).toBeInTheDocument();
    expect(screen.queryByText('secret')).not.toBeInTheDocument();
  });

  it('shows a spinner while the session is being checked', () => {
    renderWithAuth(
      <ProtectedRoute>
        <p>secret</p>
      </ProtectedRoute>,
      { auth: { loading: true } },
    );
    expect(screen.getByLabelText('Loading')).toBeInTheDocument();
  });

  it('renders the page for logged in users', () => {
    renderWithAuth(
      <ProtectedRoute>
        <p>secret</p>
      </ProtectedRoute>,
      { auth: { user: testUser } },
    );
    expect(screen.getByText('secret')).toBeInTheDocument();
  });
});

describe('GuestRoute', () => {
  it('redirects logged in users home', () => {
    renderWithAuth(
      <GuestRoute>
        <p>login form</p>
      </GuestRoute>,
      { route: '/login', path: '/login', auth: { user: testUser }, extraRoutes: [{ path: '/', element: <p>home</p> }] },
    );
    expect(screen.getByText('home')).toBeInTheDocument();
  });
});
