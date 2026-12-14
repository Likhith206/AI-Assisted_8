import type { Note, SortOption } from '../types/note';

export interface NoteFilters {
  query: string;
  /** A note must carry every selected tag. */
  tags: string[];
  pinnedOnly: boolean;
  sort: SortOption;
}

const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });

function compare(a: Note, b: Note, sort: SortOption): number {
  switch (sort) {
    case 'updated-desc':
      return b.updatedAt.localeCompare(a.updatedAt);
    case 'created-desc':
      return b.createdAt.localeCompare(a.createdAt);
    case 'created-asc':
      return a.createdAt.localeCompare(b.createdAt);
    case 'title-asc':
      return collator.compare(a.title, b.title);
  }
}

/** Sorts with pinned notes first; ties fall back to id for a stable order. */
export function sortNotes(notes: readonly Note[], sort: SortOption): Note[] {
  return [...notes].sort(
    (a, b) => Number(b.pinned) - Number(a.pinned) || compare(a, b, sort) || a.id.localeCompare(b.id),
  );
}

/**
 * Applies search, tag and pinned filters, then sorting. Runs entirely in the
 * browser, so results update on every keystroke with no network round-trip.
 * Search is case-insensitive and every word must appear in the title,
 * content or tags.
 */
export function filterNotes(notes: readonly Note[], filters: NoteFilters): Note[] {
  const terms = filters.query.toLowerCase().split(/\s+/).filter(Boolean);

  const matches = notes.filter((note) => {
    if (filters.pinnedOnly && !note.pinned) return false;
    if (!filters.tags.every((tag) => note.tags.includes(tag))) return false;
    if (terms.length === 0) return true;
    const haystack = `${note.title}\n${note.content}\n${note.tags.join(' ')}`.toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });

  return sortNotes(matches, filters.sort);
}

/** Every tag in use, with how many notes carry it, alphabetically. */
export function countTags(notes: readonly Note[]): Array<{ tag: string; count: number }> {
  const counts = new Map<string, number>();
  for (const note of notes) {
    for (const tag of note.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts.entries()].map(([tag, count]) => ({ tag, count })).sort((a, b) => collator.compare(a.tag, b.tag));
}
