import type { Note } from '../types/note';

let counter = 0;

export function makeNote(overrides: Partial<Note> = {}): Note {
  counter += 1;
  const ts = overrides.createdAt ?? new Date(Date.UTC(2026, 0, 1, 12, 0, counter)).toISOString();
  return {
    id: `note-${counter}`,
    title: `Note ${counter}`,
    content: '',
    tags: [],
    colour: 'default',
    pinned: false,
    createdAt: ts,
    updatedAt: ts,
    ...overrides,
  };
}
