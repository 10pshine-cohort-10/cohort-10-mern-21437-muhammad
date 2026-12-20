import mammoth from 'mammoth';
import AppError from '../utils/AppError';
import { sanitizeNoteHtml, toPlainText } from '../utils/sanitize';
import { parseCsv, unguardFormula } from './csv';
import { escapeHtml, NOTE_MARKER } from './exporters';

export type ImportFormat = 'csv' | 'doc' | 'docx';

/** What the importers hand to the notes service: unvalidated, the schema runs afterwards. */
export interface ImportedNote {
  title: string;
  content: string;
  isPinned: boolean;
  tags: string[];
}

const MAX_TITLE = 200;
const MAX_TAGS = 10;
const MAX_TAG_LENGTH = 40;
const OLE_SIGNATURE = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
const ZIP_SIGNATURE = Buffer.from([0x50, 0x4b, 0x03, 0x04]);

/** Makes free text usable as a tag: letters, digits, spaces, dashes and underscores only. */
export function normalizeTags(raw: string[]): string[] {
  const tags = raw
    .map((tag) => tag.replace(/[^\p{L}\p{N} _-]/gu, '').trim().toLowerCase().slice(0, MAX_TAG_LENGTH).trim())
    .filter((tag) => /^[\p{L}\p{N}]/u.test(tag));
  return [...new Set(tags)].slice(0, MAX_TAGS);
}

function clipTitle(title: string): string {
  return title.replace(/\s+/g, ' ').trim().slice(0, MAX_TITLE);
}

function titleFromFilename(name: string): string {
  return clipTitle(name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
}

// ---------- CSV ----------

const COLUMN_ALIASES: Record<'title' | 'content' | 'tags' | 'pinned', string[]> = {
  title: ['title', 'name', 'subject', 'heading'],
  content: ['content', 'body', 'text', 'note', 'notes', 'description', 'details'],
  tags: ['tags', 'tag', 'labels', 'label', 'categories'],
  pinned: ['pinned', 'is_pinned', 'ispinned', 'starred', 'favorite', 'favourite'],
};

function findColumn(header: string[], field: keyof typeof COLUMN_ALIASES): number {
  return header.findIndex((name) => COLUMN_ALIASES[field].includes(name));
}

function textToHtml(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

export function importCsv(text: string): ImportedNote[] {
  const rows = parseCsv(text);
  if (rows.length < 2) throw AppError.validation([{ field: 'file', message: 'The CSV needs a header row and at least one note.' }]);

  const header = rows[0].map((name) => name.trim().toLowerCase());
  const titleCol = findColumn(header, 'title');
  const contentCol = findColumn(header, 'content');
  if (titleCol === -1 && contentCol === -1) {
    throw AppError.validation([{ field: 'file', message: 'The CSV needs a "title" or "content" column in its first row.' }]);
  }
  const tagsCol = findColumn(header, 'tags');
  const pinnedCol = findColumn(header, 'pinned');
  const cell = (row: string[], col: number): string => (col === -1 ? '' : unguardFormula((row[col] ?? '').trim()));

  const notes: ImportedNote[] = [];
  for (const row of rows.slice(1)) {
    const body = cell(row, contentCol);
    let title = clipTitle(cell(row, titleCol));
    if (!title && !body) continue;
    // a file with only a content column still imports, using the first line as the title
    if (!title) title = clipTitle(body.split('\n', 1)[0]).slice(0, 60);

    notes.push({
      title,
      content: textToHtml(body),
      tags: normalizeTags(cell(row, tagsCol).split(/[,;|]/)),
      isPinned: /^(true|1|yes|y|x)$/i.test(cell(row, pinnedCol)),
    });
  }
  if (notes.length === 0) throw AppError.validation([{ field: 'file', message: 'No notes were found in that CSV.' }]);
  return notes;
}

// ---------- Word HTML (.doc) ----------

const NOTE_BLOCK = new RegExp(`<!--${NOTE_MARKER}\\s+(\\{[^]*?\\})\\s*-->([^]*?)<!--/${NOTE_MARKER}-->`, 'g');

function firstMatch(html: string, pattern: RegExp): string | undefined {
  return pattern.exec(html)?.[1];
}

function parseMeta(json: string): { tags: string[]; pinned: boolean } {
  try {
    const meta = JSON.parse(json) as { tags?: unknown; pinned?: unknown };
    return {
      tags: Array.isArray(meta.tags) ? meta.tags.map(String) : [],
      pinned: meta.pinned === true,
    };
  } catch {
    return { tags: [], pinned: false };
  }
}

function bodyOf(html: string): string {
  return firstMatch(html, /<body[^>]*>([^]*?)<\/body>/i) ?? html;
}

export function importWordHtml(html: string, filename = 'Imported note'): ImportedNote[] {
  const notes: ImportedNote[] = [];

  // our own exports: one block per note, with tags and the pinned flag in the marker
  for (const match of html.matchAll(NOTE_BLOCK)) {
    const meta = parseMeta(match[1]);
    let inner = match[2];
    const heading = /<h1[^>]*>([^]*?)<\/h1>/i.exec(inner);
    const title = clipTitle(toPlainText(heading?.[1] ?? '')) || titleFromFilename(filename);
    if (heading) inner = inner.replace(heading[0], '');
    inner = inner.replace(/<p class="note-tags">[^]*?<\/p>/i, '');
    notes.push({ title, content: sanitizeNoteHtml(inner).trim(), tags: normalizeTags(meta.tags), isPinned: meta.pinned });
  }
  if (notes.length > 0) return notes;

  // any other Word or HTML document becomes one note
  let body = bodyOf(html);
  const docTitle = clipTitle(toPlainText(firstMatch(html, /<title[^>]*>([^]*?)<\/title>/i) ?? ''));
  const heading = /<h[12][^>]*>([^]*?)<\/h[12]>/i.exec(body);
  let title = docTitle;
  if (!title && heading) {
    title = clipTitle(toPlainText(heading[1]));
    body = body.replace(heading[0], '');
  }
  const content = sanitizeNoteHtml(body).trim();
  if (!title) title = clipTitle(toPlainText(content).slice(0, 80)) || titleFromFilename(filename);
  if (toPlainText(content) === '' && !heading) {
    throw AppError.validation([{ field: 'file', message: 'That document has no text to import.' }]);
  }
  return [{ title, content, tags: [], isPinned: false }];
}

// ---------- Word (.docx) ----------

export async function importDocx(buffer: Buffer, filename = 'Imported note'): Promise<ImportedNote[]> {
  let html: string;
  try {
    html = (await mammoth.convertToHtml({ buffer })).value;
  } catch {
    throw AppError.validation([{ field: 'file', message: 'That .docx file could not be read. Is it damaged?' }]);
  }

  // mammoth marks headings and paragraphs, so the first heading (or line) can be the title
  const heading = /<h[1-3][^>]*>([^]*?)<\/h[1-3]>/i.exec(html);
  let title = heading ? clipTitle(toPlainText(heading[1])) : '';
  if (heading && title) html = html.replace(heading[0], '');
  const content = sanitizeNoteHtml(html).trim();
  if (!title) title = titleFromFilename(filename) || clipTitle(toPlainText(content).slice(0, 80));
  if (!title) throw AppError.validation([{ field: 'file', message: 'That document has no text to import.' }]);
  return [{ title, content, tags: [], isPinned: false }];
}

// ---------- entry point ----------

function bytesStartWith(buffer: Buffer, signature: Buffer): boolean {
  return buffer.length >= signature.length && buffer.subarray(0, signature.length).equals(signature);
}

export async function importFile(format: ImportFormat, buffer: Buffer, filename: string): Promise<ImportedNote[]> {
  if (buffer.length === 0) throw AppError.validation([{ field: 'file', message: 'That file is empty.' }]);

  if (format === 'docx') {
    if (!bytesStartWith(buffer, ZIP_SIGNATURE)) {
      throw AppError.validation([{ field: 'file', message: 'That is not a valid .docx file.' }]);
    }
    return importDocx(buffer, filename);
  }

  // old binary Word files can't be read without a converter, say so instead of importing garbage
  if (bytesStartWith(buffer, OLE_SIGNATURE)) {
    throw AppError.validation([
      { field: 'file', message: 'This is an old binary Word file. Save it as .docx or "Web Page (.html)" in Word and try again.' },
    ]);
  }
  if (format === 'doc' && bytesStartWith(buffer, ZIP_SIGNATURE)) return importDocx(buffer, filename);

  const text = buffer.toString('utf8').replace(/^\uFEFF/, '');
  return format === 'csv' ? importCsv(text) : importWordHtml(text, filename);
}
