import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppShell } from './AppShell';
import { renderWithAuth, testUser } from '../test/renderWithAuth';

describe('AppShell', () => {
  it('has Dashboard, Notes and Profile links and no user name', () => {
    renderWithAuth(<AppShell />, { auth: { user: testUser } });
    const nav = screen.getByRole('navigation', { name: 'Main' });

    expect(nav).toHaveTextContent(/Dashboard.*Notes.*Profile/);
    expect(within(nav).getByRole('link', { name: 'Notes' })).toHaveAttribute('href', '/notes');
    expect(screen.queryByText(testUser.name)).not.toBeInTheDocument();
  });

  it('logs out', async () => {
    const { auth } = renderWithAuth(<AppShell />, { auth: { user: testUser } });
    await userEvent.click(screen.getByRole('button', { name: 'Log out' }));
    await waitFor(() => expect(auth.logout).toHaveBeenCalled());
  });
});
