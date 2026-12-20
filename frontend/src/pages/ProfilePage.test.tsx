import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ProfilePage from './ProfilePage';
import { ApiError } from '../api/client';
import { renderWithAuth, testUser } from '../test/renderWithAuth';

function renderProfile(updateProfile = jest.fn().mockResolvedValue(undefined)) {
  return renderWithAuth(<ProfilePage />, { auth: { user: testUser, updateProfile } });
}

describe('ProfilePage', () => {
  it('shows the current details in an editable form, with save disabled until something changes', () => {
    renderProfile();
    expect(screen.getByLabelText('Name')).toHaveValue('Ayesha Khan');
    expect(screen.getByLabelText('Email')).toHaveValue('ayesha@test.com');
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  });

  it('saves the edited name and email', async () => {
    const { auth } = renderProfile();
    const name = screen.getByLabelText('Name');
    await userEvent.clear(name);
    await userEvent.type(name, '  Ayesha Ali ');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(auth.updateProfile).toHaveBeenCalledWith('Ayesha Ali', 'ayesha@test.com'));
    expect(await screen.findByText('Profile updated')).toBeInTheDocument();
  });

  it('requires a name without calling the API', async () => {
    const { auth } = renderProfile();
    await userEvent.clear(screen.getByLabelText('Name'));
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('Name is required')).toBeInTheDocument();
    expect(auth.updateProfile).not.toHaveBeenCalled();
  });

  it('shows a server error on the email field', async () => {
    renderProfile(jest.fn().mockRejectedValue(new ApiError(409, 'An account with this email already exists', [{ field: 'email', message: 'This email is already registered' }])));
    const email = screen.getByLabelText('Email');
    await userEvent.clear(email);
    await userEvent.type(email, 'taken@test.com');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('This email is already registered')).toBeInTheDocument();
  });

  it('resets the form', async () => {
    renderProfile();
    await userEvent.type(screen.getByLabelText('Name'), 'x');
    await userEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.getByLabelText('Name')).toHaveValue('Ayesha Khan');
  });

  it('changes the theme', async () => {
    renderProfile();
    await userEvent.click(screen.getByRole('radio', { name: 'Dark' }));
    expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked();
  });
});
