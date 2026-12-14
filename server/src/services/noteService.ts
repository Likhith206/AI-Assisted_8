import { randomUUID } from 'node:crypto';
import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import type { CreateNoteInput, Note, NoteColour, NoteQuery, NoteSort, UpdateNoteInput } from '../types/note.js';

interface NoteRow {
  id: string;
  title: string;
  content: string;
  tags: string;
  colour: string;
  pinned: number;
  created_at: string;
  updated_at: string;
}

const ORDER_BY: Record<NoteSort, string> = {
  'updated-desc': 'updated_at DESC',
  'updated-asc': 'updated_at ASC',
  'created-desc': 'created_at DESC',
  'created-asc': 'created_at ASC',
  'title-asc': 'title COLLATE NOCASE ASC',
};

function toNote(row: NoteRow): Note {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    tags: JSON.parse(row.tags) as string[],
    colour: row.colour as NoteColour,
    pinned: row.pinned === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Escapes LIKE wildcards so user input such as "100%" is matched literally. */
function likePattern(term: string): string {
  return `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

/**
 * Data-access + business rules for notes. Knows nothing about HTTP or sockets,
 * which keeps it easy to unit test and reuse.
 */
export class NoteService {
  constructor(
    private readonly db: DatabaseSync,
    private readonly now: () => Date = () => new Date(),
  ) {}

  list(query: NoteQuery = {}): Note[] {
    const where: string[] = [];
    const params: SQLInputValue[] = [];

    const terms = (query.q ?? '').trim().split(/\s+/).filter(Boolean);
    for (const term of terms) {
      where.push(`(title LIKE ? ESCAPE '\\' OR content LIKE ? ESCAPE '\\')`);
      params.push(likePattern(term), likePattern(term));
    }

    for (const tag of query.tags ?? []) {
      where.push('EXISTS (SELECT 1 FROM json_each(notes.tags) WHERE json_each.value = ?)');
      params.push(tag);
    }

    if (query.pinned) {
      where.push('pinned = 1');
    }

    // Pinned notes always come first; the chosen sort applies within each group.
    const sql = `
      SELECT * FROM notes
      ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
      ORDER BY pinned DESC, ${ORDER_BY[query.sort ?? 'updated-desc']}, id ASC
    `;

    const rows = this.db.prepare(sql).all(...params) as unknown as NoteRow[];
    return rows.map(toNote);
  }

  get(id: string): Note | undefined {
    const row = this.db.prepare('SELECT * FROM notes WHERE id = ?').get(id) as NoteRow | undefined;
    return row ? toNote(row) : undefined;
  }

  create(input: CreateNoteInput): Note {
    const timestamp = this.now().toISOString();
    const note: Note = {
      id: randomUUID(),
      ...input,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    this.db
      .prepare(
        `INSERT INTO notes (id, title, content, tags, colour, pinned, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        note.id,
        note.title,
        note.content,
        JSON.stringify(note.tags),
        note.colour,
        note.pinned ? 1 : 0,
        note.createdAt,
        note.updatedAt,
      );

    return note;
  }

  /** Returns the updated note, or undefined when the id does not exist. */
  update(id: string, changes: UpdateNoteInput): Note | undefined {
    const existing = this.get(id);
    if (!existing) return undefined;

    const updated: Note = {
      ...existing,
      ...changes,
      // createdAt is never touched; updatedAt always moves forward.
      createdAt: existing.createdAt,
      updatedAt: this.nextTimestamp(existing.updatedAt),
    };

    this.db
      .prepare(
        `UPDATE notes
            SET title = ?, content = ?, tags = ?, colour = ?, pinned = ?, updated_at = ?
          WHERE id = ?`,
      )
      .run(
        updated.title,
        updated.content,
        JSON.stringify(updated.tags),
        updated.colour,
        updated.pinned ? 1 : 0,
        updated.updatedAt,
        id,
      );

    return updated;
  }

  /** Returns true when a note was deleted, false when the id did not exist. */
  delete(id: string): boolean {
    const result = this.db.prepare('DELETE FROM notes WHERE id = ?').run(id);
    return Number(result.changes) > 0;
  }

  /**
   * Clients use updatedAt to discard stale real-time events, so it must be
   * strictly increasing even when two edits land within the same millisecond.
   */
  private nextTimestamp(previous: string): string {
    const now = this.now().getTime();
    const prev = Date.parse(previous);
    return new Date(now > prev ? now : prev + 1).toISOString();
  }
}
