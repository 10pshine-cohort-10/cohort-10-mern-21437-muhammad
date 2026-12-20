import { Note } from '../types';

export function makeNote(overrides: Partial<Note> = {}): Note {
  return {
    id: 1,
    title: 'Trip plan',
    content: '<p>Book the <strong>flights</strong> first</p>',
    isPinned: false,
    tags: ['travel'],
    createdAt: '2026-02-01T09:00:00.000Z',
    updatedAt: '2026-02-03T09:00:00.000Z',
    ...overrides,
  };
}
