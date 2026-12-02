import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LoginPage from './LoginPage';
import { renderWithAuth } from '../test/renderWithAuth';
import { ApiError } from '../api/client';

function setup(login = jest.fn().mockResolvedValue(undefined)) {
  return renderWithAuth(<LoginPage />, {
    route: '/login',
    path: '/login',
    auth: { login },
    extraRoutes: [{ path: '/', element: <p>dashboard</p> }],
  });
}

describe('LoginPage', () => {
  it('shows errors when submitted empty', async () => {
    const { auth } = setup();
    await userEvent.click(screen.getByRole('button', { name: /log in/i }));

    expect(screen.getByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(auth.login).not.toHaveBeenCalled();
  });

  it('logs in and goes to the dashboard', async () => {
    const { auth } = setup();

    await userEvent.type(screen.getByLabelText('Email'), 'ayesha@test.com');
    await userEvent.type(screen.getByLabelText('Password'), 'secret123');
    await userEvent.click(screen.getByRole('button', { name: /log in/i }));

    expect(auth.login).toHaveBeenCalledWith('ayesha@test.com', 'secret123');
    expect(await screen.findByText('dashboard')).toBeInTheDocument();
  });

  it('shows the server error when login fails', async () => {
    setup(jest.fn().mockRejectedValue(new ApiError(401, 'Incorrect email or password')));

    await userEvent.type(screen.getByLabelText('Email'), 'ayesha@test.com');
    await userEvent.type(screen.getByLabelText('Password'), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: /log in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect email or password');
    expect(screen.getByRole('button', { name: /log in/i })).toBeEnabled();
  });
});
