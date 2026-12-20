/** Plain text of a note's HTML, for card previews. DOMParser never runs scripts or loads images. */
export function htmlToText(html: string): string {
  // textContent glues blocks together ("Title" + "text" -> "Titletext"), so mark where each one ends
  const spaced = html.replace(/<\/(p|h[1-6]|li|blockquote|pre|div)>|<br\s*\/?>/gi, ' $&');
  const doc = new DOMParser().parseFromString(spaced, 'text/html');
  return (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim();
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** "design, Work ,ideas" -> ["design", "work", "ideas"] */
export function parseTags(raw: string): string[] {
  const tags = raw
    .split(',')
    .map((tag) => tag.trim().toLowerCase())
    .filter(Boolean);
  return [...new Set(tags)];
}

/** Chips already added plus whatever is still typed in the field, without duplicates. */
export function mergeTags(tags: string[], pending: string): string[] {
  return [...new Set([...tags, ...parseTags(pending)])];
}

export function isEmptyHtml(html: string): boolean {
  return htmlToText(html) === '';
}

/** A stable hue per tag, so "work" is always the same colour wherever it shows up. */
export function tagHue(tag: string): number {
  let hash = 0;
  for (const char of tag) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 360;
  return hash;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

/** "just now", "5 min ago", "yesterday", or a date for anything older than a week. */
export function relativeTime(iso: string, now: Date = new Date()): string {
  const seconds = Math.round((now.getTime() - new Date(iso).getTime()) / 1000);
  if (seconds < 45) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  return formatDate(iso);
}

export function greeting(now = new Date()): string {
  const hour = now.getHours();
  if (hour < 5) return 'Up late';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/** Notes created per day for the last `days` days, oldest first. Days are in local time. */
export function notesPerDay(notes: { createdAt: string }[], days: number, now: Date = new Date()): { date: Date; count: number }[] {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1));
  const buckets = Array.from({ length: days }, (_, i) => ({ date: new Date(start.getFullYear(), start.getMonth(), start.getDate() + i), count: 0 }));
  for (const note of notes) {
    const created = new Date(note.createdAt);
    const index = Math.round((new Date(created.getFullYear(), created.getMonth(), created.getDate()).getTime() - start.getTime()) / 86_400_000);
    if (index >= 0 && index < days) buckets[index].count += 1;
  }
  return buckets;
}
