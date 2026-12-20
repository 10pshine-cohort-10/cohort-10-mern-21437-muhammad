import { apiDownload, apiRequest } from './client';
import { Note, NotePayload, TagCount } from '../types';

export interface ListParams {
  search?: string;
  tag?: string;
  pinned?: boolean;
}

export type ExportFormat = 'pdf' | 'doc' | 'md' | 'csv' | 'json';
export type ImportFileFormat = 'csv' | 'doc' | 'docx';

function toQuery(params: Record<string, string | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) query.set(key, value);
  }
  const text = query.toString();
  return text ? `?${text}` : '';
}

export const notesApi = {
  list: (params: ListParams = {}, signal?: AbortSignal) =>
    apiRequest<Note[]>(
      `/notes${toQuery({ search: params.search, tag: params.tag, pinned: params.pinned ? 'true' : undefined })}`,
      { signal },
    ),

  get: (id: number, signal?: AbortSignal) => apiRequest<Note>(`/notes/${id}`, { signal }),

  create: (payload: NotePayload) => apiRequest<Note>('/notes', { method: 'POST', body: payload }),

  update: (id: number, payload: NotePayload) =>
    apiRequest<Note>(`/notes/${id}`, { method: 'PUT', body: payload }),

  remove: (id: number) => apiRequest<void>(`/notes/${id}`, { method: 'DELETE' }),

  tags: (signal?: AbortSignal) => apiRequest<TagCount[]>('/tags', { signal }),

  /** All notes, or only the given ids, as a downloadable file. */
  exportAs: (format: ExportFormat, ids?: number[]) =>
    apiDownload(`/notes/export${toQuery({ format, ids: ids?.join(',') })}`),

  importNotes: (notes: NotePayload[]) =>
    apiRequest<{ imported: number }>('/notes/import', { method: 'POST', body: { notes } }),

  importFile: (format: ImportFileFormat, file: File) =>
    apiRequest<{ imported: number }>(`/notes/import/file${toQuery({ format, name: file.name })}`, {
      method: 'POST',
      file,
    }),
};
