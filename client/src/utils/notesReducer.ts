import type { Note } from '../types/note';

/**
 * All note state changes go through this pure reducer. The same note can
 * arrive twice — once from our own HTTP response and once from the socket
 * broadcast — and in either order, so every action is idempotent:
 *
 *  - `upsert` replaces by id (never duplicates) and ignores anything older
 *    than what we already have (compared by updatedAt);
 *  - `remove` remembers deleted ids so a late, stale upsert can't resurrect
 *    a note that has already been deleted.
 */
export interface NotesState {
  notes: Note[];
  deletedIds: ReadonlySet<string>;
}

export type NotesAction =
  | { type: 'loaded'; notes: Note[] }
  | { type: 'upsert'; note: Note }
  | { type: 'remove'; id: string };

export const initialNotesState: NotesState = { notes: [], deletedIds: new Set() };

export function notesReducer(state: NotesState, action: NotesAction): NotesState {
  switch (action.type) {
    case 'loaded':
      // The server is the source of truth after a (re)fetch.
      return { ...state, notes: dedupe(action.notes) };

    case 'upsert': {
      const incoming = action.note;
      if (state.deletedIds.has(incoming.id)) return state;

      const index = state.notes.findIndex((n) => n.id === incoming.id);
      if (index === -1) return { ...state, notes: [incoming, ...state.notes] };

      const current = state.notes[index]!;
      if (Date.parse(current.updatedAt) > Date.parse(incoming.updatedAt)) return state; // stale
      if (current.updatedAt === incoming.updatedAt && sameNote(current, incoming)) return state; // no-op

      const notes = state.notes.slice();
      notes[index] = incoming;
      return { ...state, notes };
    }

    case 'remove': {
      const deletedIds = new Set(state.deletedIds).add(action.id);
      return { notes: state.notes.filter((n) => n.id !== action.id), deletedIds };
    }
  }
}

function dedupe(notes: Note[]): Note[] {
  const seen = new Set<string>();
  return notes.filter((n) => (seen.has(n.id) ? false : (seen.add(n.id), true)));
}

function sameNote(a: Note, b: Note): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
