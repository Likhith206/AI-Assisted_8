/**
 * Colour palette shared with the client (client/src/types/note.ts keeps an
 * identical list). Storing a palette key rather than a raw hex value means the
 * UI owns the actual shades and the API can reject arbitrary values.
 */
export const NOTE_COLOURS = [
  'default',
  'rose',
  'amber',
  'lime',
  'emerald',
  'sky',
  'violet',
  'slate',
] as const;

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

export const NOTE_SORTS = ['updated-desc', 'updated-asc', 'created-desc', 'created-asc', 'title-asc'] as const;
export type NoteSort = (typeof NOTE_SORTS)[number];

export interface NoteQuery {
  /** Free-text search over title and content (all words must match). */
  q?: string;
  /** Only notes that carry every one of these tags. */
  tags?: string[];
  /** When true, only pinned notes. */
  pinned?: boolean;
  sort?: NoteSort;
}

export interface CreateNoteInput {
  title: string;
  content: string;
  tags: string[];
  colour: NoteColour;
  pinned: boolean;
}

export type UpdateNoteInput = Partial<CreateNoteInput>;
