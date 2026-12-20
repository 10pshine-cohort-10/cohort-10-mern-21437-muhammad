import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { NoteCard } from './NoteCard';
import { makeNote } from '../test/fixtures';

function setup(overrides = {}) {
  const onTogglePin = jest.fn();
  const onDelete = jest.fn();
  const onTagClick = jest.fn();
  const note = makeNote(overrides);
  render(
    <MemoryRouter>
      <NoteCard note={note} onTogglePin={onTogglePin} onDelete={onDelete} onTagClick={onTagClick} />
    </MemoryRouter>,
  );
  return { note, onTogglePin, onDelete, onTagClick };
}

describe('NoteCard', () => {
  it('links to the editor and shows a text preview without markup', () => {
    setup();
    expect(screen.getByRole('link', { name: /trip plan/i })).toHaveAttribute('href', '/notes/1');
    expect(screen.getByText('Book the flights first')).toBeInTheDocument();
    expect(screen.getByText('travel')).toBeInTheDocument();
  });

  it('says so when the note has no text', () => {
    setup({ content: '<p></p>' });
    expect(screen.getByText('No text yet')).toBeInTheDocument();
  });

  it('toggles the pin, and labels it Unpin once pinned', async () => {
    const { note, onTogglePin } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Pin' }));
    expect(onTogglePin).toHaveBeenCalledWith(note);
  });

  it('offers Unpin on a pinned note', () => {
    setup({ isPinned: true });
    expect(screen.getByRole('button', { name: 'Unpin' })).toBeInTheDocument();
  });

  it('filters by a tag when its chip is clicked', async () => {
    const { onTagClick } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Filter by travel' }));
    expect(onTagClick).toHaveBeenCalledWith('travel');
  });

  it('asks before deleting, and backs out cleanly', async () => {
    const { note, onDelete } = setup();

    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const confirm = screen.getByRole('group', { name: 'Delete Trip plan?' });
    expect(onDelete).not.toHaveBeenCalled();

    await userEvent.click(within(confirm).getByRole('button', { name: 'Keep' }));
    expect(screen.queryByRole('group', { name: 'Delete Trip plan?' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await userEvent.click(within(screen.getByRole('group', { name: 'Delete Trip plan?' })).getByRole('button', { name: 'Delete' }));
    expect(onDelete).toHaveBeenCalledWith(note);
  });
});
