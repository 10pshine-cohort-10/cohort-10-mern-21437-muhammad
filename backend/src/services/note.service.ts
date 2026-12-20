import type { NoteRepository } from '../repositories/note.repository';
import type { Note, NoteFilters, NoteInput, TagCount } from '../types/domain';
import { importSchema } from '../validation/schemas';
import type { NoteBody } from '../validation/schemas';
import AppError from '../utils/AppError';
import { sanitizeNoteHtml, toPlainText } from '../utils/sanitize';
import { renderExport } from '../files/exporters';
import type { ExportFormat } from '../files/exporters';
import { importFile } from '../files/importers';
import type { ImportFormat } from '../files/importers';
import logger from '../config/logger';

export interface ExportResult {
  filename: string;
  contentType: string;
  body: Buffer;
}

const log = logger.child({ module: 'notes' });

function toInput(body: NoteBody): NoteInput {
  const content = sanitizeNoteHtml(body.content);
  return {
    title: body.title,
    content,
    contentText: toPlainText(content),
    isPinned: body.isPinned,
    tags: body.tags,
  };
}

/** ASCII file name for one note, so the Content-Disposition header never needs encoding. */
function slug(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'note';
}

export default class NoteService {
  constructor(private readonly notes: NoteRepository) {}

  list(userId: number, filters: NoteFilters): Promise<Note[]> {
    return this.notes.list(userId, filters);
  }

  async get(userId: number, id: number): Promise<Note> {
    const note = await this.notes.findById(userId, id);
    // another user's note and a missing note look identical, so ids can't be probed
    if (!note) throw AppError.notFound('Note not found');
    return note;
  }

  async create(userId: number, body: NoteBody): Promise<Note> {
    const note = await this.notes.create(userId, toInput(body));
    log.info({ userId, noteId: note.id }, 'Note created');
    return note;
  }

  async update(userId: number, id: number, body: NoteBody): Promise<Note> {
    const note = await this.notes.update(userId, id, toInput(body));
    if (!note) throw AppError.notFound('Note not found');
    log.info({ userId, noteId: id }, 'Note updated');
    return note;
  }

  async remove(userId: number, id: number): Promise<void> {
    const removed = await this.notes.remove(userId, id);
    if (!removed) throw AppError.notFound('Note not found');
    log.info({ userId, noteId: id }, 'Note deleted');
  }

  tags(userId: number): Promise<TagCount[]> {
    return this.notes.tagCounts(userId);
  }

  /** Exports all of the user's notes, or just the given ones, in the requested format. */
  async exportFile(userId: number, format: ExportFormat, ids?: number[]): Promise<ExportResult> {
    let notes = await this.notes.list(userId, {});
    if (ids) {
      const wanted = new Set(ids);
      notes = notes.filter((note) => wanted.has(note.id));
      if (notes.length === 0) throw AppError.notFound('Note not found');
    }

    const file = await renderExport(format, notes);
    const base = notes.length === 1 && ids ? slug(notes[0].title) : `notes-${new Date().toISOString().slice(0, 10)}`;
    log.info({ userId, format, count: notes.length }, 'Notes exported');
    return { filename: `${base}.${file.extension}`, contentType: file.contentType, body: file.body };
  }

  /** Imports notes that were already parsed from a JSON backup. */
  async import(userId: number, bodies: NoteBody[]): Promise<number> {
    const imported = await this.notes.createMany(userId, bodies.map(toInput));
    log.info({ userId, count: imported }, 'Notes imported');
    return imported;
  }

  /** Imports a CSV, Word or HTML file: parse it, run every note through the normal validation, then save. */
  async importFromFile(userId: number, format: ImportFormat, file: Buffer, filename: string): Promise<number> {
    const parsed = await importFile(format, file, filename);
    const result = importSchema.safeParse({ notes: parsed });
    if (!result.success) {
      const first = result.error.issues[0];
      const position = typeof first.path[1] === 'number' ? ` (note ${first.path[1] + 1})` : '';
      throw AppError.validation([{ field: 'file', message: `${first.message}${position}` }]);
    }
    return this.import(userId, result.data.notes);
  }
}
