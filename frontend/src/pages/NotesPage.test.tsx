import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import NotesPage from './NotesPage';
import { notesApi } from '../api/notes';
import { renderWithAuth, testUser } from '../test/renderWithAuth';
import { makeNote } from '../test/fixtures';
import { ApiError } from '../api/client';

jest.mock('../api/notes');
const api = jest.mocked(notesApi);

const notes = [
  makeNote({ id: 1, title: 'Trip plan', isPinned: true }),
  makeNote({ id: 2, title: 'Recipes', content: '<p>pasta</p>', tags: ['food'] }),
];

function renderDashboard() {
  return renderWithAuth(<NotesPage />, { auth: { user: testUser } });
}

beforeEach(() => {
  api.list.mockResolvedValue(notes);
  api.tags.mockResolvedValue([
    { name: 'travel', count: 1 },
    { name: 'food', count: 1 },
  ]);
});

describe('NotesPage', () => {
  it('loads and lists the notes with a count', async () => {
    renderDashboard();

    expect(await screen.findByRole('link', { name: /trip plan/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /recipes/i })).toBeInTheDocument();
    expect(screen.getByText('2 notes')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'New note' })).toHaveAttribute('href', '/notes/new');
  });

  it('shows a friendly empty state', async () => {
    api.list.mockResolvedValue([]);
    api.tags.mockResolvedValue([]);
    renderDashboard();

    expect(await screen.findByText('No notes yet.')).toBeInTheDocument();
  });

  it('shows the error when loading fails', async () => {
    api.list.mockRejectedValue(new ApiError(500, 'The server fell over'));
    renderDashboard();

    expect(await screen.findByRole('alert')).toHaveTextContent('The server fell over');
  });

  it('searches after the user stops typing', async () => {
    renderDashboard();
    await screen.findByRole('link', { name: /trip plan/i });

    await userEvent.type(screen.getByRole('searchbox', { name: 'Search notes' }), 'pasta');

    await waitFor(() => expect(api.list).toHaveBeenLastCalledWith({ search: 'pasta', tag: '', pinned: false }, expect.any(AbortSignal)));
  });

  it('filters by tag and clears the filter on a second click', async () => {
    renderDashboard();
    const chip = await screen.findByRole('button', { name: 'food (1)' });

    await userEvent.click(chip);
    await waitFor(() => expect(api.list).toHaveBeenLastCalledWith({ search: '', tag: 'food', pinned: false }, expect.any(AbortSignal)));
    expect(chip).toHaveAttribute('aria-pressed', 'true');

    await userEvent.click(chip);
    await waitFor(() => expect(api.list).toHaveBeenLastCalledWith({ search: '', tag: '', pinned: false }, expect.any(AbortSignal)));
  });

  it('pins a note by sending the whole note back with the flag flipped', async () => {
    api.update.mockResolvedValue(notes[1]);
    renderDashboard();
    await screen.findByRole('link', { name: /recipes/i });

    await userEvent.click(screen.getAllByRole('button', { name: 'Pin' })[0]);

    await waitFor(() =>
      expect(api.update).toHaveBeenCalledWith(2, { title: 'Recipes', content: '<p>pasta</p>', isPinned: true, tags: ['food'] }),
    );
  });

  it('deletes a note after confirmation and reloads', async () => {
    api.remove.mockResolvedValue(undefined);
    renderDashboard();
    await screen.findByRole('link', { name: /recipes/i });

    await userEvent.click(screen.getAllByRole('button', { name: 'Delete' })[1]);
    await userEvent.click(within(screen.getByRole('group', { name: 'Delete Recipes?' })).getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(api.remove).toHaveBeenCalledWith(2));
    await waitFor(() => expect(api.list).toHaveBeenCalledTimes(2));
  });

  it('filters from a tag on a card', async () => {
    renderDashboard();
    await userEvent.click(await screen.findByRole('button', { name: 'Filter by food' }));
    await waitFor(() => expect(api.list).toHaveBeenLastCalledWith({ search: '', tag: 'food', pinned: false }, expect.any(AbortSignal)));
  });

  it('only shows pinned notes when the Pinned toggle is on', async () => {
    renderDashboard();
    await screen.findByRole('link', { name: /recipes/i });
    await userEvent.click(screen.getByRole('button', { name: /pinned/i, pressed: false }));
    await waitFor(() => expect(api.list).toHaveBeenLastCalledWith({ search: '', tag: '', pinned: true }, expect.any(AbortSignal)));
  });

  it('exports every note in the chosen format', async () => {
    api.exportAs.mockResolvedValue({ blob: new Blob(['%PDF']), filename: 'notes-2026-12-21.pdf' });
    const createObjectURL = jest.fn(() => 'blob:x');
    Object.assign(URL, { createObjectURL, revokeObjectURL: jest.fn() });
    jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    renderDashboard();
    await screen.findByRole('link', { name: /recipes/i });

    await userEvent.click(screen.getByRole('button', { name: /export/i }));
    await userEvent.click(screen.getByRole('menuitem', { name: /pdf document/i }));

    await waitFor(() => expect(api.exportAs).toHaveBeenCalledWith('pdf', undefined));
    expect(await screen.findByText('Downloaded notes-2026-12-21.pdf')).toBeInTheDocument();
  });

  it('sends a CSV file to the server to import', async () => {
    api.importFile.mockResolvedValue({ imported: 3 });
    renderDashboard();
    await screen.findByRole('link', { name: /recipes/i });

    const file = new File(['title,content\nA,b'], 'list.csv', { type: 'text/csv' });
    await userEvent.upload(screen.getByLabelText('Import notes file'), file);

    await waitFor(() => expect(api.importFile).toHaveBeenCalledWith('csv', file));
    expect(await screen.findByText('Imported 3 notes from list.csv')).toBeInTheDocument();
    expect(api.importNotes).not.toHaveBeenCalled();
  });

  it('sends a Word file to the server to import', async () => {
    api.importFile.mockResolvedValue({ imported: 1 });
    renderDashboard();
    await screen.findByRole('link', { name: /recipes/i });

    const file = new File(['<html></html>'], 'Report.doc', { type: 'application/msword' });
    await userEvent.upload(screen.getByLabelText('Import notes file'), file);

    await waitFor(() => expect(api.importFile).toHaveBeenCalledWith('doc', file));
  });

  it('shows the reason when the server rejects an imported file', async () => {
    api.importFile.mockRejectedValue(new ApiError(422, 'Please fix the highlighted fields', [{ field: 'file', message: 'Title is required (note 2)' }]));
    renderDashboard();
    await screen.findByRole('link', { name: /recipes/i });

    await userEvent.upload(screen.getByLabelText('Import notes file'), new File(['x'], 'bad.csv', { type: 'text/csv' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Title is required (note 2)');
  });

  it('imports an exported file', async () => {
    api.importNotes.mockResolvedValue({ imported: 1 });
    renderDashboard();
    await screen.findByRole('link', { name: /recipes/i });

    const file = new File([JSON.stringify({ notes: [{ title: 'From file', content: '<p>x</p>', tags: ['a'], isPinned: true }] })], 'notes.json', {
      type: 'application/json',
    });
    await userEvent.upload(screen.getByLabelText('Import notes file'), file);

    await waitFor(() =>
      expect(api.importNotes).toHaveBeenCalledWith([{ title: 'From file', content: '<p>x</p>', tags: ['a'], isPinned: true }]),
    );
    expect(await screen.findByText('Imported 1 note from notes.json')).toBeInTheDocument();
  });

  it('rejects a file that is not JSON without calling the API', async () => {
    renderDashboard();
    await screen.findByRole('link', { name: /recipes/i });

    await userEvent.upload(screen.getByLabelText('Import notes file'), new File(['not json'], 'notes.json', { type: 'application/json' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('That file is not valid JSON.');
    expect(api.importNotes).not.toHaveBeenCalled();
  });
});
