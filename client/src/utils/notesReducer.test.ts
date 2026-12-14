import { describe, expect, it } from 'vitest';
import { makeNote } from '../test/fixtures';
import { initialNotesState, notesReducer, type NotesState } from './notesReducer';

const withNotes = (...notes: ReturnType<typeof makeNote>[]): NotesState => notesReducer(initialNotesState, { type: 'loaded', notes });

describe('notesReducer', () => {
  it('loads notes and drops duplicate ids', () => {
    const a = makeNote();
    const state = withNotes(a, a, makeNote());
    expect(state.notes).toHaveLength(2);
  });

  it('never duplicates a note received twice (HTTP response + socket echo)', () => {
    const note = makeNote();
    let state = notesReducer(initialNotesState, { type: 'upsert', note });
    state = notesReducer(state, { type: 'upsert', note });
    state = notesReducer(state, { type: 'upsert', note: { ...note } });
    expect(state.notes).toEqual([note]);
  });

  it('replaces a note with a newer version', () => {
    const note = makeNote({ title: 'old' });
    const newer = { ...note, title: 'new', updatedAt: '2030-01-01T00:00:00.000Z' };
    const state = notesReducer(withNotes(note), { type: 'upsert', note: newer });
    expect(state.notes).toEqual([newer]);
  });

  it('ignores a stale version that arrives late', () => {
    const note = makeNote({ title: 'v2', updatedAt: '2030-01-01T00:00:02.000Z' });
    const stale = { ...note, title: 'v1', updatedAt: '2030-01-01T00:00:01.000Z' };
    const state = withNotes(note);
    expect(notesReducer(state, { type: 'upsert', note: stale })).toBe(state);
  });

  it('removes notes and does not let a late update resurrect them', () => {
    const note = makeNote();
    let state = notesReducer(withNotes(note), { type: 'remove', id: note.id });
    expect(state.notes).toEqual([]);
    state = notesReducer(state, { type: 'upsert', note: { ...note, updatedAt: '2031-01-01T00:00:00.000Z' } });
    expect(state.notes).toEqual([]);
  });

  it('treats removing an unknown id as a no-op on the list', () => {
    const note = makeNote();
    const state = notesReducer(withNotes(note), { type: 'remove', id: 'ghost' });
    expect(state.notes).toEqual([note]);
  });
});
