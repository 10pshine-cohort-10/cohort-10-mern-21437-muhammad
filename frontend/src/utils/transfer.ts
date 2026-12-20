import { ExportFormat, ImportFileFormat } from '../api/notes';
import { IconName } from '../components/Icon';
import { NotePayload } from '../types';

export interface ExportOption {
  format: ExportFormat;
  label: string;
  hint: string;
  icon: IconName;
}

export const EXPORT_OPTIONS: ExportOption[] = [
  { format: 'pdf', label: 'PDF document', hint: '.pdf', icon: 'fileText' },
  { format: 'doc', label: 'Word document', hint: '.doc', icon: 'file' },
  { format: 'md', label: 'Markdown', hint: '.md', icon: 'markdown' },
  { format: 'csv', label: 'Spreadsheet', hint: '.csv', icon: 'table' },
  { format: 'json', label: 'Backup', hint: '.json', icon: 'braces' },
];

/** What the file picker offers. The server also checks, this just keeps people from picking a .png. */
export const IMPORT_ACCEPT = '.json,.csv,.doc,.docx,.html,.htm,application/json,text/csv';
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

export type ImportKind = { kind: 'json' } | { kind: 'file'; format: ImportFileFormat };

export function importKindFor(filename: string): ImportKind | null {
  const ext = filename.toLowerCase().split('.').pop() ?? '';
  if (ext === 'json') return { kind: 'json' };
  if (ext === 'csv') return { kind: 'file', format: 'csv' };
  if (ext === 'docx') return { kind: 'file', format: 'docx' };
  if (ext === 'doc' || ext === 'html' || ext === 'htm') return { kind: 'file', format: 'doc' };
  return null;
}

// the JSON backup is { notes: [...] }, a bare array is accepted too
export function notesFromJson(text: string): NotePayload[] {
  const data: unknown = JSON.parse(text);
  const list = Array.isArray(data) ? data : (data as { notes?: unknown } | null)?.notes;
  if (!Array.isArray(list)) throw new Error('This file does not look like a notes backup.');
  return list.map((item) => {
    const note = (item ?? {}) as Partial<NotePayload>;
    return {
      title: String(note.title ?? ''),
      content: String(note.content ?? ''),
      isPinned: Boolean(note.isPinned),
      tags: Array.isArray(note.tags) ? note.tags.map(String) : [],
    };
  });
}
