import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import NoteEditorPage from './NoteEditorPage';
import { notesApi } from '../api/notes';
import { ApiError } from '../api/client';
import { renderWithAuth, testUser } from '../test/renderWithAuth';
import { makeNote } from '../test/fixtures';

jest.mock('../api/notes');
const api = jest.mocked(notesApi);

// the real editor needs a layout engine; its own test covers the toolbar
jest.mock('../components/RichTextEditor', () => ({
  RichTextEditor: ({ initialContent, onChange }: { initialContent: string; onChange: (html: string) => void }) => (
    <textarea aria-label="Note body" defaultValue={initialContent} onChange={(e) => onChange(`<p>${e.target.value}</p>`)} />
  ),
}));

const dashboard = { path: '/notes', element: <p>dashboard page</p> };

function renderNew() {
  return renderWithAuth(<NoteEditorPage />, { auth: { user: testUser }, route: '/notes/new', path: '/notes/new', extraRoutes: [dashboard] });
}

function renderExisting(id = '5') {
  return renderWithAuth(<NoteEditorPage />, { auth: { user: testUser }, route: `/notes/${id}`, path: '/notes/:id', extraRoutes: [dashboard] });
}

describe('NoteEditorPage (new note)', () => {
  it('requires a title before saving', async () => {
    renderNew();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Give the note a title')).toBeInTheDocument();
    expect(api.create).not.toHaveBeenCalled();
  });

  it('saves the note with cleaned up tags and returns to the dashboard', async () => {
    api.create.mockResolvedValue(makeNote());
    renderNew();

    await userEvent.type(screen.getByLabelText('Title'), '  Reading list ');
    await userEvent.type(screen.getByLabelText('Note body'), 'Dune');
    await userEvent.type(screen.getByLabelText('Tags'), 'Books, books, Sci-Fi');
    await userEvent.click(screen.getByLabelText('Pin to top'));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(api.create).toHaveBeenCalledWith({ title: 'Reading list', content: '<p>Dune</p>', isPinned: true, tags: ['books', 'sci-fi'] }),
    );
    expect(await screen.findByText('dashboard page')).toBeInTheDocument();
  });

  it('shows server side field errors and stays on the page', async () => {
    api.create.mockRejectedValue(new ApiError(422, 'Please fix the highlighted fields', [{ field: 'tags.1', message: 'Tags can only use letters' }]));
    renderNew();

    await userEvent.type(screen.getByLabelText('Title'), 'x');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Tags can only use letters')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Please fix the highlighted fields');
    expect(screen.queryByText('dashboard page')).not.toBeInTheDocument();
  });

  it('cancels straight away when nothing changed', async () => {
    renderNew();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText('dashboard page')).toBeInTheDocument();
  });

  it('asks before throwing away changes', async () => {
    const confirm = jest.spyOn(window, 'confirm').mockReturnValue(false);
    renderNew();

    await userEvent.type(screen.getByLabelText('Title'), 'draft');
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(confirm).toHaveBeenCalled();
    expect(screen.queryByText('dashboard page')).not.toBeInTheDocument();

    confirm.mockReturnValue(true);
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText('dashboard page')).toBeInTheDocument();
  });
});

describe('NoteEditorPage (existing note)', () => {
  it('loads the note into the form and updates it', async () => {
    api.get.mockResolvedValue(makeNote({ id: 5, title: 'Old title', content: '<p>old</p>', tags: ['a', 'b'] }));
    api.update.mockResolvedValue(makeNote());
    renderExisting();

    const title = await screen.findByLabelText('Title');
    expect(title).toHaveValue('Old title');
    expect(screen.getByText('a')).toBeInTheDocument();
    expect(screen.getByText('b')).toBeInTheDocument();

    await userEvent.clear(title);
    await userEvent.type(title, 'New title');
    await userEvent.click(screen.getByRole('button', { name: 'Remove a' }));
    await userEvent.type(screen.getByLabelText('Tags'), 'c{Enter}');
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(api.update).toHaveBeenCalledWith(5, { title: 'New title', content: '<p>old</p>', isPinned: false, tags: ['b', 'c'] }),
    );
  });

  it('saves with Ctrl+S', async () => {
    api.get.mockResolvedValue(makeNote({ id: 5, title: 'Old title' }));
    api.update.mockResolvedValue(makeNote());
    renderExisting();

    await screen.findByLabelText('Title');
    await userEvent.keyboard('{Control>}s{/Control}');

    await waitFor(() => expect(api.update).toHaveBeenCalledWith(5, expect.objectContaining({ title: 'Old title' })));
  });

  it('exports just this note', async () => {
    api.get.mockResolvedValue(makeNote({ id: 5, title: 'Trip plan' }));
    api.exportAs.mockResolvedValue({ blob: new Blob(['# x']), filename: 'trip-plan.md' });
    Object.assign(URL, { createObjectURL: jest.fn(() => 'blob:x'), revokeObjectURL: jest.fn() });
    jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    renderExisting();

    await userEvent.click(await screen.findByRole('button', { name: /export/i }));
    await userEvent.click(screen.getByRole('menuitem', { name: /markdown/i }));

    await waitFor(() => expect(api.exportAs).toHaveBeenCalledWith('md', [5]));
  });

  it('counts words in the body', async () => {
    renderNew();
    await userEvent.type(screen.getByLabelText('Note body'), 'one two three');
    expect(screen.getByText('3 words')).toBeInTheDocument();
  });

  it('says so when the note does not exist', async () => {
    api.get.mockRejectedValue(new ApiError(404, 'Note not found'));
    renderExisting('99');

    expect(await screen.findByRole('alert')).toHaveTextContent('That note does not exist.');
    expect(screen.getByRole('link', { name: 'Back to your notes' })).toBeInTheDocument();
  });

  it('does not call the API for a nonsense id', async () => {
    renderExisting('abc');
    expect(await screen.findByRole('alert')).toHaveTextContent('That note does not exist.');
    expect(api.get).not.toHaveBeenCalled();
  });

  it('deletes after a confirmation step', async () => {
    api.get.mockResolvedValue(makeNote({ id: 5 }));
    api.remove.mockResolvedValue(undefined);
    renderExisting();

    await userEvent.click(await screen.findByRole('button', { name: 'Delete note' }));
    expect(api.remove).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete' }));

    await waitFor(() => expect(api.remove).toHaveBeenCalledWith(5));
    expect(await screen.findByText('dashboard page')).toBeInTheDocument();
  });
});
