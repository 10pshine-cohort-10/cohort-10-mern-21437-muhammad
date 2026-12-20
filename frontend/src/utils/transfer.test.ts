import { importKindFor, notesFromJson } from './transfer';

describe('importKindFor', () => {
  it.each([
    ['backup.json', { kind: 'json' }],
    ['List.CSV', { kind: 'file', format: 'csv' }],
    ['report.docx', { kind: 'file', format: 'docx' }],
    ['notes.doc', { kind: 'file', format: 'doc' }],
    ['page.html', { kind: 'file', format: 'doc' }],
  ])('%s', (name, expected) => {
    expect(importKindFor(name)).toEqual(expected);
  });

  it('refuses anything else', () => {
    expect(importKindFor('photo.png')).toBeNull();
    expect(importKindFor('README')).toBeNull();
  });
});

describe('notesFromJson', () => {
  it('reads a backup and fills in missing fields', () => {
    expect(notesFromJson('{"notes":[{"title":"a","tags":["x"],"isPinned":1},{}]}')).toEqual([
      { title: 'a', content: '', tags: ['x'], isPinned: true },
      { title: '', content: '', tags: [], isPinned: false },
    ]);
  });

  it('accepts a bare array', () => {
    expect(notesFromJson('[{"title":"a"}]')).toHaveLength(1);
  });

  it('throws on JSON that is not a backup, and on broken JSON', () => {
    expect(() => notesFromJson('{"hello":1}')).toThrow('does not look like a notes backup');
    expect(() => notesFromJson('null')).toThrow('does not look like a notes backup');
    expect(() => notesFromJson('nope')).toThrow(SyntaxError);
  });
});
