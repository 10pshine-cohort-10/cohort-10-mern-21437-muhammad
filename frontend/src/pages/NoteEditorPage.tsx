import { FormEvent, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ApiError } from '../api/client';
import { notesApi } from '../api/notes';
import { Icon } from '../components/Icon';
import { Menu } from '../components/Menu';
import { RichTextEditor } from '../components/RichTextEditor';
import { TagInput } from '../components/TagInput';
import { useToast } from '../context/toastContext';
import { useNoteTransfer } from '../hooks/useNoteTransfer';
import { useShortcut } from '../hooks/useShortcut';
import { errorMessage, fieldErrorsFrom, FieldErrors } from '../utils/errors';
import { countWords, htmlToText, mergeTags, relativeTime } from '../utils/text';
import { EXPORT_OPTIONS } from '../utils/transfer';

interface Draft {
  title: string;
  content: string;
  tags: string[];
  isPinned: boolean;
}

const EMPTY_DRAFT: Draft = { title: '', content: '', tags: [], isPinned: false };
const WORDS_PER_MINUTE = 200;

// server errors for tags come back as tags.0, tags.1 ... so fold them into one message
function tagError(errors: FieldErrors): string | undefined {
  const key = Object.keys(errors).find((k) => k === 'tags' || k.startsWith('tags.'));
  return key ? errors[key] : undefined;
}

function sameDraft(a: Draft, b: Draft): boolean {
  return a.title === b.title && a.content === b.content && a.isPinned === b.isPinned && a.tags.join('\n') === b.tags.join('\n');
}

export default function NoteEditorPage() {
  const { id } = useParams();
  const noteId = id ? Number(id) : null;
  const invalidId = noteId !== null && !Number.isInteger(noteId);
  const navigate = useNavigate();
  const toast = useToast();
  const transfer = useNoteTransfer();
  const form = useRef<HTMLFormElement>(null);

  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [saved, setSaved] = useState<Draft>(EMPTY_DRAFT);
  const [pendingTag, setPendingTag] = useState('');
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(noteId !== null);
  const [loadError, setLoadError] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    if (noteId === null || invalidId) return;

    const controller = new AbortController();
    notesApi
      .get(noteId, controller.signal)
      .then((note) => {
        const loaded = { title: note.title, content: note.content, tags: note.tags, isPinned: note.isPinned };
        setDraft(loaded);
        setSaved(loaded);
        setUpdatedAt(note.updatedAt);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === 'AbortError') return;
        setLoadError(err instanceof ApiError && err.status === 404 ? 'That note does not exist.' : errorMessage(err, 'Could not load this note.'));
        setLoading(false);
      });

    return () => controller.abort();
  }, [noteId, invalidId]);

  const dirty = !sameDraft(draft, saved) || pendingTag.trim() !== '';
  const words = countWords(htmlToText(draft.content));

  // warn before closing the tab with unsaved work
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  useShortcut('s', () => form.current?.requestSubmit(), { mod: true });

  function update<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function cancel() {
    if (dirty && !window.confirm('Discard your changes?')) return;
    navigate('/notes');
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setFormError('');

    if (!draft.title.trim()) {
      setErrors({ title: 'Give the note a title' });
      return;
    }
    setErrors({});
    setSaving(true);

    const payload = { title: draft.title.trim(), content: draft.content, isPinned: draft.isPinned, tags: mergeTags(draft.tags, pendingTag) };
    try {
      if (noteId === null) await notesApi.create(payload);
      else await notesApi.update(noteId, payload);
      toast.success(noteId === null ? 'Note created' : 'Changes saved');
      navigate('/notes');
    } catch (err) {
      setErrors(fieldErrorsFrom(err));
      setFormError(errorMessage(err, 'Could not save the note.'));
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (noteId === null) return;
    setSaving(true);
    try {
      await notesApi.remove(noteId);
      toast.success(`Deleted “${saved.title}”`);
      navigate('/notes');
    } catch (err) {
      setFormError(errorMessage(err, 'Could not delete the note.'));
      setConfirmingDelete(false);
      setSaving(false);
    }
  }

  if (loading && !invalidId) {
    return (
      <div className="center" aria-label="Loading note">
        <div className="spinner" />
      </div>
    );
  }

  if (loadError || invalidId) {
    return (
      <main className="page narrow">
        <div className="empty">
          <div className="empty-art" aria-hidden="true">
            <Icon name="file" size={34} />
          </div>
          <div className="alert alert-error" role="alert">
            {loadError || 'That note does not exist.'}
          </div>
          <Link to="/notes" className="btn btn-ghost">
            <Icon name="arrowLeft" size={16} />
            Back to your notes
          </Link>
        </div>
      </main>
    );
  }

  const tagsMessage = tagError(errors);

  return (
    <main className="page narrow">
      <form ref={form} onSubmit={handleSubmit} noValidate>
        <div className="editor-head">
          <Link to="/notes" className="back-link" onClick={(e) => {
            if (dirty) {
              e.preventDefault();
              cancel();
            }
          }}>
            <Icon name="arrowLeft" size={16} />
            All notes
          </Link>

          <span className={`save-state${dirty ? ' is-dirty' : ''}`} aria-live="polite">
            {dirty ? 'Unsaved changes' : updatedAt ? `Saved ${relativeTime(updatedAt)}` : 'New note'}
          </span>

          <div className="head-actions">
            {noteId !== null && (
              <Menu
                label="Export"
                icon="download"
                disabled={transfer.busy}
                heading={dirty ? 'Download the last saved version' : 'Download this note'}
                items={EXPORT_OPTIONS.filter((o) => o.format !== 'json').map((option) => ({
                  label: option.label,
                  hint: option.hint,
                  icon: option.icon,
                  onSelect: () => void transfer.exportNotes(option.format, [noteId]),
                }))}
              />
            )}
            <button type="button" className="btn btn-ghost" onClick={cancel} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving} title="Save (Ctrl+S)">
              <Icon name="check" size={16} />
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>

        <h1 className="sr-only">{noteId === null ? 'New note' : 'Edit note'}</h1>

        {formError && (
          <div className="alert alert-error" role="alert">
            <Icon name="alert" size={16} />
            {formError}
          </div>
        )}

        <div className="field">
          <label htmlFor="title" className="sr-only">
            Title
          </label>
          <input
            id="title"
            className="input input-title"
            placeholder="Untitled"
            value={draft.title}
            maxLength={200}
            autoFocus={noteId === null}
            onChange={(e) => update('title', e.target.value)}
            aria-invalid={Boolean(errors.title)}
          />
          {errors.title && <span className="field-error">{errors.title}</span>}
        </div>

        <div className="meta-row">
          <div className="field grow">
            <label htmlFor="tags" className="field-label">
              <Icon name="tag" size={14} />
              Tags
            </label>
            <TagInput
              id="tags"
              tags={draft.tags}
              onChange={(tags) => update('tags', tags)}
              pending={pendingTag}
              onPendingChange={setPendingTag}
              invalid={Boolean(tagsMessage)}
            />
            {tagsMessage ? <span className="field-error">{tagsMessage}</span> : <span className="hint">Press Enter or comma to add a tag</span>}
          </div>

          <label className={`switch${draft.isPinned ? ' is-on' : ''}`}>
            <input type="checkbox" checked={draft.isPinned} onChange={(e) => update('isPinned', e.target.checked)} />
            <span className="switch-track" aria-hidden="true">
              <span className="switch-thumb" />
            </span>
            <Icon name="pin" size={14} filled={draft.isPinned} />
            Pin to top
          </label>
        </div>

        <div className="field">
          <span className="sr-only" id="body-label">
            Body
          </span>
          <RichTextEditor initialContent={draft.content} label="Note body" onChange={(html) => update('content', html)} />
          {errors.content && <span className="field-error">{errors.content}</span>}
          <div className="editor-foot muted">
            <span>
              {words} {words === 1 ? 'word' : 'words'}
            </span>
            <span>{Math.max(1, Math.ceil(words / WORDS_PER_MINUTE))} min read</span>
            <span className="editor-foot-hint">
              <kbd>Ctrl</kbd>+<kbd>S</kbd> to save
            </span>
          </div>
        </div>

        {noteId !== null && (
          <div className="danger-zone">
            {confirmingDelete ? (
              <span className="confirm" role="group" aria-label="Confirm delete">
                <span>Delete this note for good?</span>
                <button type="button" className="btn btn-danger-solid btn-sm" onClick={handleDelete} disabled={saving}>
                  Yes, delete
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmingDelete(false)}>
                  Keep it
                </button>
              </span>
            ) : (
              <button type="button" className="btn btn-danger btn-sm" onClick={() => setConfirmingDelete(true)} disabled={saving}>
                <Icon name="trash" size={14} />
                Delete note
              </button>
            )}
          </div>
        )}
      </form>
    </main>
  );
}
