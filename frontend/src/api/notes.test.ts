import { notesApi } from './notes';
import * as client from './client';

describe('notesApi', () => {
  let request: jest.SpyInstance;

  beforeEach(() => {
    request = jest.spyOn(client, 'apiRequest').mockResolvedValue([] as never);
  });

  it('sends only the filters that are set', async () => {
    await notesApi.list({ search: 'trip plan', tag: 'travel', pinned: true });
    expect(request).toHaveBeenCalledWith('/notes?search=trip+plan&tag=travel&pinned=true', { signal: undefined });
  });

  it('asks for the plain list when there are no filters', async () => {
    await notesApi.list({ search: '', pinned: false });
    expect(request).toHaveBeenCalledWith('/notes', { signal: undefined });
  });

  it('creates, updates and deletes with the right verbs and paths', async () => {
    const payload = { title: 'a', content: '', tags: [], isPinned: false };

    await notesApi.create(payload);
    await notesApi.update(4, payload);
    await notesApi.remove(4);

    expect(request).toHaveBeenNthCalledWith(1, '/notes', { method: 'POST', body: payload });
    expect(request).toHaveBeenNthCalledWith(2, '/notes/4', { method: 'PUT', body: payload });
    expect(request).toHaveBeenNthCalledWith(3, '/notes/4', { method: 'DELETE' });
  });

  it('asks for an export in the chosen format, optionally for some notes', async () => {
    const download = jest.spyOn(client, 'apiDownload').mockResolvedValue({ blob: new Blob(), filename: 'x' });

    await notesApi.exportAs('pdf');
    await notesApi.exportAs('csv', [3, 7]);

    expect(download).toHaveBeenNthCalledWith(1, '/notes/export?format=pdf');
    expect(download).toHaveBeenNthCalledWith(2, '/notes/export?format=csv&ids=3%2C7');
  });

  it('uploads a file with its format and name', async () => {
    const file = new File(['a,b'], 'My list.csv');
    await notesApi.importFile('csv', file);
    expect(request).toHaveBeenCalledWith('/notes/import/file?format=csv&name=My+list.csv', { method: 'POST', file });
  });

  it('wraps imported notes in a notes property', async () => {
    const note = { title: 'a', content: '', tags: [], isPinned: false };
    await notesApi.importNotes([note]);
    expect(request).toHaveBeenCalledWith('/notes/import', { method: 'POST', body: { notes: [note] } });
  });
});
