import type { CSSProperties } from 'react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { notesApi } from '../api/notes';
import { Icon, IconName } from '../components/Icon';
import { TagChip } from '../components/TagChip';
import { useAuth } from '../context/authContext';
import { Note, TagCount } from '../types';
import { errorMessage } from '../utils/errors';
import { greeting, htmlToText, notesPerDay, relativeTime, tagHue } from '../utils/text';

const DAYS = 14;

interface Loaded {
  notes: Note[];
  tags: TagCount[];
}

function ActivityChart({ notes }: { notes: Note[] }) {
  const days = useMemo(() => notesPerDay(notes, DAYS), [notes]);
  const max = Math.max(1, ...days.map((d) => d.count));
  const total = days.reduce((sum, d) => sum + d.count, 0);
  const label = `${total} ${total === 1 ? 'note' : 'notes'} created in the last ${DAYS} days`;

  return (
    <figure className="chart" aria-label={label}>
      <figcaption>
        <strong>Activity</strong>
        <span className="muted">{label}</span>
      </figcaption>
      <svg viewBox={`0 0 ${DAYS * 24} 120`} role="img" aria-label={label} preserveAspectRatio="none">
        {days.map((day, i) => {
          const height = (day.count / max) * 90;
          return (
            <g key={i}>
              <rect className="bar-bg" x={i * 24 + 4} y={0} width={16} height={100} rx={4} />
              <rect className="bar" x={i * 24 + 4} y={100 - height} width={16} height={height} rx={4}>
                <title>{`${day.date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}: ${day.count}`}</title>
              </rect>
              {(i === 0 || i === DAYS - 1 || i === Math.floor(DAYS / 2)) && (
                <text x={i * 24 + 12} y={116} textAnchor="middle">
                  {day.date.getDate()}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

function TagBars({ tags }: { tags: TagCount[] }) {
  const top = [...tags].sort((a, b) => b.count - a.count).slice(0, 6);
  const max = Math.max(1, ...top.map((t) => t.count));
  if (!top.length) return <p className="muted">Tag your notes and they will show up here.</p>;

  return (
    <ul className="tag-bars">
      {top.map((tag) => (
        <li key={tag.name} style={{ '--tag-hue': tagHue(tag.name) } as CSSProperties}>
          <Link to={`/notes?tag=${encodeURIComponent(tag.name)}`} className="tag-bar-label">
            {tag.name}
          </Link>
          <span className="tag-bar-track">
            <span className="tag-bar-fill" style={{ width: `${(tag.count / max) * 100}%` }} />
          </span>
          <span className="tag-count">{tag.count}</span>
        </li>
      ))}
    </ul>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([notesApi.list({}, controller.signal), notesApi.tags(controller.signal)])
      .then(([notes, tags]) => setData({ notes, tags }))
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === 'AbortError') return;
        setError(errorMessage(err, 'Could not load your dashboard.'));
      });
    return () => controller.abort();
  }, []);

  const stats: { label: string; value: number | undefined; icon: IconName; to: string }[] = [
    { label: 'Notes', value: data?.notes.length, icon: 'notes', to: '/notes' },
    { label: 'Pinned', value: data?.notes.filter((n) => n.isPinned).length, icon: 'pin', to: '/notes?pinned=1' },
    { label: 'Tags', value: data?.tags.length, icon: 'tag', to: '/notes' },
  ];
  const recent = data ? [...data.notes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5) : [];

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">{greeting()}{user ? `, ${user.name.split(' ')[0]}` : ''}</p>
          <h1>Dashboard</h1>
        </div>
        <Link to="/notes/new" className="btn btn-primary">
          <Icon name="plus" size={16} />
          <span className="btn-label">New note</span>
        </Link>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          <Icon name="alert" size={16} />
          {error}
        </div>
      )}

      <section className="stats" aria-label="Your notes in numbers">
        {stats.map((card) => (
          <Link to={card.to} className="card stat" key={card.label}>
            <span className="stat-icon">
              <Icon name={card.icon} size={18} />
            </span>
            <strong>{card.value ?? '–'}</strong>
            <span className="muted">{card.label}</span>
          </Link>
        ))}
      </section>

      {data && (
        <div className="dash-grid">
          <section className="card dash-panel">
            <ActivityChart notes={data.notes} />
          </section>

          <section className="card dash-panel" aria-labelledby="tags-heading">
            <h2 id="tags-heading">Top tags</h2>
            <TagBars tags={data.tags} />
          </section>

          <section className="card dash-panel dash-wide" aria-labelledby="recent-heading">
            <h2 id="recent-heading">Recently edited</h2>
            {recent.length === 0 ? (
              <p className="muted">
                No notes yet. <Link to="/notes/new">Write the first one</Link>.
              </p>
            ) : (
              <ul className="recent-list">
                {recent.map((note) => (
                  <li key={note.id}>
                    <Link to={`/notes/${note.id}`}>
                      <span className="recent-title">
                        {note.isPinned && <Icon name="pin" size={13} filled />}
                        {note.title}
                      </span>
                      <span className="muted recent-preview">{htmlToText(note.content)}</span>
                    </Link>
                    <span className="tag-row">
                      {note.tags.slice(0, 2).map((tag) => (
                        <TagChip key={tag} tag={tag} />
                      ))}
                    </span>
                    <time className="muted" dateTime={note.updatedAt}>
                      {relativeTime(note.updatedAt)}
                    </time>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
