import { describe, expect, it } from 'vitest';
import { makeNote } from '../test/fixtures';
import type { Note } from '../types/note';
import { countTags, filterNotes, type NoteFilters } from './filterNotes';

const base: NoteFilters = { query: '', tags: [], pinnedOnly: false, sort: 'updated-desc' };
const titles = (notes: Note[]) => notes.map((n) => n.title);

const notes = [
  makeNote({ title: 'Alpha', content: 'Quarterly planning meeting', tags: ['work'], updatedAt: '2026-01-03T00:00:00.000Z', createdAt: '2026-01-01T00:00:00.000Z' }),
  makeNote({ title: 'Bravo', content: 'Buy milk', tags: ['home'], pinned: true, updatedAt: '2026-01-02T00:00:00.000Z', createdAt: '2026-01-02T00:00:00.000Z' }),
  makeNote({ title: 'Charlie', content: 'Meeting notes', tags: ['work', 'urgent'], updatedAt: '2026-01-05T00:00:00.000Z', createdAt: '2026-01-03T00:00:00.000Z' }),
  makeNote({ title: 'delta', content: '', tags: [], pinned: true, updatedAt: '2026-01-04T00:00:00.000Z', createdAt: '2026-01-04T00:00:00.000Z' }),
];

describe('filterNotes', () => {
  it('puts pinned notes first, then sorts by most recently updated', () => {
    expect(titles(filterNotes(notes, base))).toEqual(['delta', 'Bravo', 'Charlie', 'Alpha']);
  });

  it('sorts oldest first and by title, still keeping pinned notes on top', () => {
    expect(titles(filterNotes(notes, { ...base, sort: 'created-asc' }))).toEqual(['Bravo', 'delta', 'Alpha', 'Charlie']);
    expect(titles(filterNotes(notes, { ...base, sort: 'title-asc' }))).toEqual(['Bravo', 'delta', 'Alpha', 'Charlie']);
  });

  it('searches title and content case-insensitively', () => {
    expect(titles(filterNotes(notes, { ...base, query: 'MEETING' }))).toEqual(['Charlie', 'Alpha']);
    expect(titles(filterNotes(notes, { ...base, query: 'bravo' }))).toEqual(['Bravo']);
  });

  it('requires every search word to match', () => {
    expect(titles(filterNotes(notes, { ...base, query: 'meeting quarterly' }))).toEqual(['Alpha']);
    expect(filterNotes(notes, { ...base, query: 'meeting milk' })).toEqual([]);
  });

  it('filters by tags (all selected tags must be present)', () => {
    expect(titles(filterNotes(notes, { ...base, tags: ['work'] }))).toEqual(['Charlie', 'Alpha']);
    expect(titles(filterNotes(notes, { ...base, tags: ['work', 'urgent'] }))).toEqual(['Charlie']);
  });

  it('filters pinned notes and combines every filter', () => {
    expect(titles(filterNotes(notes, { ...base, pinnedOnly: true }))).toEqual(['delta', 'Bravo']);
    expect(titles(filterNotes(notes, { ...base, pinnedOnly: true, tags: ['home'], query: 'milk' }))).toEqual(['Bravo']);
    expect(filterNotes(notes, { ...base, pinnedOnly: true, tags: ['work'] })).toEqual([]);
  });

  it('does not mutate the input array', () => {
    const copy = [...notes];
    filterNotes(notes, { ...base, sort: 'title-asc' });
    expect(notes).toEqual(copy);
  });
});

describe('countTags', () => {
  it('counts tag usage alphabetically', () => {
    expect(countTags(notes)).toEqual([
      { tag: 'home', count: 1 },
      { tag: 'urgent', count: 1 },
      { tag: 'work', count: 2 },
    ]);
  });
});
