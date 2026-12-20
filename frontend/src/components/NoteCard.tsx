import { useState } from 'react';
import { Link } from 'react-router';
import { Note } from '../types';
import { formatDate, htmlToText, relativeTime } from '../utils/text';
import { Icon } from './Icon';
import { TagChip } from './TagChip';

interface Props {
  note: Note;
  onTogglePin: (note: Note) => void;
  onDelete: (note: Note) => void;
  onTagClick?: (tag: string) => void;
  activeTag?: string;
  busy?: boolean;
}

export function NoteCard({ note, onTogglePin, onDelete, onTagClick, activeTag, busy = false }: Props) {
  const [confirming, setConfirming] = useState(false);
  const preview = htmlToText(note.content);

  return (
    <article className={`note-card${note.isPinned ? ' is-pinned' : ''}${busy ? ' is-busy' : ''}`}>
      <div className="note-card-actions">
        <button
          type="button"
          className={`icon-btn icon-btn-sm${note.isPinned ? ' is-on' : ''}`}
          aria-pressed={note.isPinned}
          aria-label={note.isPinned ? 'Unpin' : 'Pin'}
          title={note.isPinned ? 'Unpin' : 'Pin to top'}
          disabled={busy}
          onClick={() => onTogglePin(note)}
        >
          <Icon name="pin" size={15} filled={note.isPinned} />
        </button>
        <button
          type="button"
          className="icon-btn icon-btn-sm danger"
          aria-label="Delete"
          title="Delete"
          disabled={busy}
          onClick={() => setConfirming(true)}
        >
          <Icon name="trash" size={15} />
        </button>
      </div>

      <Link to={`/notes/${note.id}`} className="note-card-body">
        <h2>{note.title}</h2>
        {preview ? <p className="note-preview">{preview}</p> : <p className="note-preview muted">No text yet</p>}
      </Link>

      {note.tags.length > 0 && (
        <div className="tag-row" aria-label="Tags">
          {note.tags.map((tag) =>
            onTagClick ? (
              <TagChip key={tag} tag={tag} active={activeTag === tag} label={`Filter by ${tag}`} onClick={() => onTagClick(tag)} />
            ) : (
              <TagChip key={tag} tag={tag} />
            ),
          )}
        </div>
      )}

      <footer className="note-card-foot">
        <time dateTime={note.updatedAt} title={`Edited ${formatDate(note.updatedAt)}`}>
          <Icon name="clock" size={13} />
          {relativeTime(note.updatedAt)}
        </time>
      </footer>

      {confirming && (
        <div className="card-confirm" role="group" aria-label={`Delete ${note.title}?`}>
          <p>Delete this note?</p>
          <div className="card-confirm-actions">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirming(false)} autoFocus>
              Keep
            </button>
            <button type="button" className="btn btn-danger-solid btn-sm" disabled={busy} onClick={() => onDelete(note)}>
              <Icon name="trash" size={14} />
              Delete
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
