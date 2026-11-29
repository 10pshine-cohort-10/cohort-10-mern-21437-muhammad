import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SignupPage from './SignupPage';
import { renderWithAuth } from '../test/renderWithAuth';
import { ApiError } from '../api/client';

async function fillForm(values: { name?: string; email?: string; password?: string; confirm?: string }) {
  const { name = 'Ayesha', email = 'ayesha@test.com', password = 'secret123', confirm = password } = values;
  await userEvent.type(screen.getByLabelText('Name'), name);
  await userEvent.type(screen.getByLabelText('Email'), email);
  await userEvent.type(screen.getByLabelText('Password'), password);
  await userEvent.type(screen.getByLabelText('Confirm password'), confirm);
}

describe('SignupPage', () => {
  it('checks the passwords match', async () => {
    const { auth } = renderWithAuth(<SignupPage />);

    await fillForm({ password: 'secret123', confirm: 'secret124' });
    await userEvent.click(screen.getByRole('button', { name: /sign up/i }));

    expect(screen.getByText("Passwords don't match")).toBeInTheDocument();
    expect(auth.register).not.toHaveBeenCalled();
  });

  it('wants a number in the password', async () => {
    renderWithAuth(<SignupPage />);
    await fillForm({ password: 'onlyletters' });
    await userEvent.click(screen.getByRole('button', { name: /sign up/i }));
    expect(screen.getByText('Use at least one letter and one number')).toBeInTheDocument();
  });

  it('registers and redirects home', async () => {
    const { auth } = renderWithAuth(<SignupPage />, {
      route: '/signup',
      path: '/signup',
      extraRoutes: [{ path: '/', element: <p>dashboard</p> }],
    });

    await fillForm({});
    await userEvent.click(screen.getByRole('button', { name: /sign up/i }));

    expect(auth.register).toHaveBeenCalledWith('Ayesha', 'ayesha@test.com', 'secret123');
    expect(await screen.findByText('dashboard')).toBeInTheDocument();
  });

  it('shows field errors coming back from the api', async () => {
    const register = jest
      .fn()
      .mockRejectedValue(new ApiError(409, 'An account with this email already exists'));
    renderWithAuth(<SignupPage />, { auth: { register } });

    await fillForm({});
    await userEvent.click(screen.getByRole('button', { name: /sign up/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('already exists');
  });
});
