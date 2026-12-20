import { ChangeEvent, DragEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { notesApi } from '../api/notes';
import { Icon } from '../components/Icon';
import { Menu } from '../components/Menu';
import { NoteCard } from '../components/NoteCard';
import { TagChip } from '../components/TagChip';
import { useToast } from '../context/toastContext';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useNoteTransfer } from '../hooks/useNoteTransfer';
import { useShortcut } from '../hooks/useShortcut';
import { Note, NotePayload, TagCount } from '../types';
import { errorMessage } from '../utils/errors';
import { EXPORT_OPTIONS, IMPORT_ACCEPT } from '../utils/transfer';

type SortKey = 'updated' | 'created' | 'title';
type View = 'grid' | 'list';

const VIEW_KEY = 'notes.view';

function toPayload(note: Note, overrides: Partial<NotePayload> = {}): NotePayload {
  return { title: note.title, content: note.content, isPinned: note.isPinned, tags: note.tags, ...overrides };
}

function sortNotes(notes: Note[], key: SortKey): Note[] {
  const byKey = (a: Note, b: Note) => {
    if (key === 'title') return a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });
    if (key === 'created') return b.createdAt.localeCompare(a.createdAt);
    return b.updatedAt.localeCompare(a.updatedAt);
  };
  // pinned notes always stay on top, the chosen order applies inside each group
  return [...notes].sort((a, b) => Number(b.isPinned) - Number(a.isPinned) || byKey(a, b));
}

function readView(): View {
  try {
    return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
}

function SkeletonGrid() {
  return (
    <div className="note-grid" aria-label="Loading notes">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="note-card skeleton" aria-hidden="true">
          <span className="sk-line sk-title" />
          <span className="sk-line" />
          <span className="sk-line sk-short" />
        </div>
      ))}
    </div>
  );
}

export default function NotesPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const transfer = useNoteTransfer();

  const [search, setSearch] = useState('');
  // the dashboard links here with ?tag= or ?pinned=1
  const [params] = useSearchParams();
  const [activeTag, setActiveTag] = useState(() => params.get('tag') ?? '');
  const [pinnedOnly, setPinnedOnly] = useState(() => params.get('pinned') === '1');
  const [sortKey, setSortKey] = useState<SortKey>('updated');
  const [view, setView] = useState<View>(readView);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [dragging, setDragging] = useState(false);
  const debouncedSearch = useDebouncedValue(search.trim());
  const fileInput = useRef<HTMLInputElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  // Results are stored with the query they answer. A result for an older query
  // simply isn't "current", so there is no need to flip a loading flag inside the effect.
  const queryKey = `${debouncedSearch}|${activeTag}|${pinnedOnly}|${reloadKey}`;
  const [result, setResult] = useState<{ key: string; notes: Note[]; tags: TagCount[] } | null>(null);
  const [failure, setFailure] = useState<{ key: string; message: string } | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    Promise.all([
      notesApi.list({ search: debouncedSearch, tag: activeTag, pinned: pinnedOnly }, controller.signal),
      notesApi.tags(controller.signal),
    ])
      .then(([noteList, tagList]) => setResult({ key: queryKey, notes: noteList, tags: tagList }))
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === 'AbortError') return;
        setFailure({ key: queryKey, message: errorMessage(err, 'Could not load your notes.') });
      });

    return () => controller.abort();
  }, [debouncedSearch, activeTag, pinnedOnly, queryKey]);

  useShortcut('/', () => searchInput.current?.focus());
  useShortcut('n', () => navigate('/notes/new'));

  const notes = useMemo(() => sortNotes(result?.notes ?? [], sortKey), [result, sortKey]);
  const tags = result?.tags ?? [];
  const fetching = result?.key !== queryKey && failure?.key !== queryKey;
  const firstLoad = fetching && result === null;
  const loadError = failure?.key === queryKey ? failure.message : '';
  const filtering = Boolean(debouncedSearch || activeTag || pinnedOnly);

  function changeView(next: View) {
    setView(next);
    try {
      localStorage.setItem(VIEW_KEY, next);
    } catch {
      // remembering the layout is a nicety, nothing breaks without it
    }
  }

  async function runOnNote(note: Note, action: () => Promise<unknown>, success: string, failureText: string) {
    setBusyId(note.id);
    try {
      await action();
      toast.success(success);
      reload();
    } catch (err) {
      toast.error(errorMessage(err, failureText));
    } finally {
      setBusyId(null);
    }
  }

  const togglePin = (note: Note) =>
    runOnNote(
      note,
      () => notesApi.update(note.id, toPayload(note, { isPinned: !note.isPinned })),
      note.isPinned ? 'Unpinned' : 'Pinned to the top',
      'Could not update the note.',
    );

  const deleteNote = (note: Note) =>
    runOnNote(note, () => notesApi.remove(note.id), `Deleted “${note.title}”`, 'Could not delete the note.');

  async function importChosen(file: File | undefined) {
    if (!file) return;
    const imported = await transfer.importFile(file);
    if (imported > 0) reload();
  }

  function handleFileInput(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    void importChosen(file);
  }

  function onDragOver(e: DragEvent) {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    setDragging(true);
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    void importChosen(e.dataTransfer.files?.[0]);
  }

  function clearFilters() {
    setSearch('');
    setActiveTag('');
    setPinnedOnly(false);
  }

  const countLabel = fetching ? 'Loading…' : `${notes.length} ${notes.length === 1 ? 'note' : 'notes'}${filtering ? ' match' : ''}`;

  return (
    <main
      className={`page dashboard${dragging ? ' is-dragging' : ''}`}
      onDragOver={onDragOver}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false);
      }}
      onDrop={onDrop}
    >
      <div className="page-head">
        <div>
          <h1>Your notes</h1>
          <p className="muted count">{countLabel}</p>
        </div>
        <div className="head-actions">
          <Menu
            label="Export"
            icon="download"
            disabled={transfer.busy || notes.length === 0}
            heading="Download all notes as"
            items={EXPORT_OPTIONS.map((option) => ({
              label: option.label,
              hint: option.hint,
              icon: option.icon,
              onSelect: () => void transfer.exportNotes(option.format),
            }))}
          />
          <button type="button" className="btn btn-ghost" onClick={() => fileInput.current?.click()} disabled={transfer.busy}>
            <Icon name="upload" size={16} />
            <span className="btn-label">Import</span>
          </button>
          <input ref={fileInput} type="file" accept={IMPORT_ACCEPT} hidden aria-label="Import notes file" onChange={handleFileInput} />
          <Link to="/notes/new" className="btn btn-primary" title="New note (N)">
            <Icon name="plus" size={16} />
            New note
          </Link>
        </div>
      </div>

      <div className="toolbar">
        <div className="search">
          <Icon name="search" size={16} className="search-icon" />
          <input
            ref={searchInput}
            type="search"
            className="input"
            placeholder="Search titles and text"
            aria-label="Search notes"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setSearch('')}
          />
          {search ? (
            <button type="button" className="icon-btn icon-btn-sm search-clear" aria-label="Clear search" onClick={() => setSearch('')}>
              <Icon name="x" size={14} />
            </button>
          ) : (
            <kbd className="search-kbd" aria-hidden="true">
              /
            </kbd>
          )}
        </div>

        <button
          type="button"
          className={`chip-toggle${pinnedOnly ? ' is-active' : ''}`}
          aria-pressed={pinnedOnly}
          onClick={() => setPinnedOnly((v) => !v)}
        >
          <Icon name="pin" size={14} filled={pinnedOnly} />
          Pinned
        </button>

        <label className="select-wrap">
          <Icon name="sort" size={15} />
          <span className="sr-only">Sort by</span>
          <select value={sortKey} onChange={(e) => setSortKey(e.target.value as SortKey)} aria-label="Sort by">
            <option value="updated">Last edited</option>
            <option value="created">Newest first</option>
            <option value="title">Title A–Z</option>
          </select>
        </label>

        <div className="segmented" role="group" aria-label="Layout">
          <button type="button" className="icon-btn" aria-label="Grid view" aria-pressed={view === 'grid'} onClick={() => changeView('grid')}>
            <Icon name="grid" size={16} />
          </button>
          <button type="button" className="icon-btn" aria-label="List view" aria-pressed={view === 'list'} onClick={() => changeView('list')}>
            <Icon name="list" size={16} />
          </button>
        </div>
      </div>

      {tags.length > 0 && (
        <div className="tag-filter" role="group" aria-label="Filter by tag">
          <Icon name="tag" size={15} className="muted" />
          {tags.map((tag) => (
            <TagChip
              key={tag.name}
              tag={tag.name}
              active={activeTag === tag.name}
              label={`${tag.name} (${tag.count})`}
              onClick={() => setActiveTag(activeTag === tag.name ? '' : tag.name)}
            >
              <span className="tag-count">{tag.count}</span>
            </TagChip>
          ))}
          {filtering && (
            <button type="button" className="link-btn" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>
      )}

      {loadError && (
        <div className="alert alert-error" role="alert">
          <Icon name="alert" size={16} />
          {loadError}
          <button type="button" className="link-btn" onClick={reload}>
            Try again
          </button>
        </div>
      )}

      {firstLoad ? (
        <SkeletonGrid />
      ) : notes.length === 0 && !loadError ? (
        <div className="empty">
          <div className="empty-art" aria-hidden="true">
            <Icon name={filtering ? 'search' : 'notes'} size={34} />
          </div>
          {filtering ? (
            <>
              <p className="empty-title">Nothing matches that</p>
              <p className="muted">Try other words, or clear the filters.</p>
              <button type="button" className="btn btn-ghost" onClick={clearFilters}>
                Clear filters
              </button>
            </>
          ) : (
            <>
              <p className="empty-title">No notes yet.</p>
              <p className="muted">Write something, or drop a .docx, .csv or backup file here to bring notes in.</p>
              <Link to="/notes/new" className="btn btn-primary">
                <Icon name="plus" size={16} />
                Write the first one
              </Link>
            </>
          )}
        </div>
      ) : (
        <div className={view === 'list' ? 'note-list' : 'note-grid'} aria-busy={fetching}>
          {notes.map((note) => (
            <NoteCard
              key={note.id}
              note={note}
              busy={busyId === note.id}
              activeTag={activeTag}
              onTagClick={(tag) => setActiveTag(activeTag === tag ? '' : tag)}
              onTogglePin={togglePin}
              onDelete={deleteNote}
            />
          ))}
        </div>
      )}

      {dragging && (
        <div className="drop-overlay" aria-hidden="true">
          <Icon name="upload" size={32} />
          <p>Drop to import</p>
          <span>.docx, .doc, .csv, .html or a .json backup</span>
        </div>
      )}

      <p className="shortcuts muted" aria-hidden="true">
        <kbd>N</kbd> new note <kbd>/</kbd> search
      </p>
    </main>
  );
}
