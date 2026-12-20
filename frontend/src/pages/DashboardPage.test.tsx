import { screen } from '@testing-library/react';
import DashboardPage from './DashboardPage';
import { notesApi } from '../api/notes';
import { ApiError } from '../api/client';
import { renderWithAuth, testUser } from '../test/renderWithAuth';
import { makeNote } from '../test/fixtures';

jest.mock('../api/notes');
const api = jest.mocked(notesApi);

const today = new Date().toISOString();

function renderDashboard() {
  return renderWithAuth(<DashboardPage />, { auth: { user: testUser } });
}

describe('DashboardPage', () => {
  it('shows counts, the activity chart, top tags and recent notes', async () => {
    api.list.mockResolvedValue([
      makeNote({ id: 1, title: 'Trip plan', isPinned: true, createdAt: today, updatedAt: today }),
      makeNote({ id: 2, title: 'Recipes', tags: ['food'], createdAt: today, updatedAt: '2020-01-01T00:00:00.000Z' }),
    ]);
    api.tags.mockResolvedValue([{ name: 'travel', count: 1 }, { name: 'food', count: 3 }]);
    renderDashboard();

    expect(await screen.findByRole('img', { name: '2 notes created in the last 14 days' })).toBeInTheDocument();
    expect(screen.getByText('Notes').previousSibling).toHaveTextContent('2');
    expect(screen.getByText('Pinned').previousSibling).toHaveTextContent('1');
    expect(screen.getByText('Tags').previousSibling).toHaveTextContent('2');
    expect(screen.getByRole('link', { name: 'food' })).toHaveAttribute('href', '/notes?tag=food');
    expect(screen.getByRole('link', { name: /trip plan/i })).toHaveAttribute('href', '/notes/1');
    expect(screen.getByRole('link', { name: /new note/i })).toHaveAttribute('href', '/notes/new');
  });

  it('invites the user to write a first note', async () => {
    api.list.mockResolvedValue([]);
    api.tags.mockResolvedValue([]);
    renderDashboard();

    expect(await screen.findByRole('link', { name: 'Write the first one' })).toBeInTheDocument();
    expect(screen.getByText(/tag your notes/i)).toBeInTheDocument();
  });

  it('shows the error when loading fails', async () => {
    api.list.mockRejectedValue(new ApiError(500, 'The server fell over'));
    api.tags.mockResolvedValue([]);
    renderDashboard();

    expect(await screen.findByRole('alert')).toHaveTextContent('The server fell over');
  });
});
