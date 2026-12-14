/** Mirrors server/src/types/note.ts — keep the two in sync. */
export const NOTE_COLOURS = ['default', 'rose', 'amber', 'lime', 'emerald', 'sky', 'violet', 'slate'] as const;
export type NoteColour = (typeof NOTE_COLOURS)[number];

export interface Note {
  id: string;
  title: string;
  content: string;
  tags: string[];
  colour: NoteColour;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

/** The editable part of a note (what the editor sends to the API). */
export interface NoteDraft {
  title: string;
  content: string;
  tags: string[];
  colour: NoteColour;
  pinned: boolean;
}

export const SORT_OPTIONS = [
  { value: 'updated-desc', label: 'Recently updated' },
  { value: 'created-desc', label: 'Recently created' },
  { value: 'created-asc', label: 'Oldest first' },
  { value: 'title-asc', label: 'Title (A–Z)' },
] as const;

export type SortOption = (typeof SORT_OPTIONS)[number]['value'];

export const LIMITS = {
  titleMax: 200,
  contentMax: 100_000,
  tagMax: 32,
  tagsMax: 20,
} as const;
