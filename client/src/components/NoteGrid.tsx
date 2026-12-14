import { useRef } from 'react';
import { useColumnCount } from '../hooks/useColumnCount';
import type { Note } from '../types/note';
import { NoteCard, type NoteCardActions } from './NoteCard';

interface NoteGridProps extends NoteCardActions {
  notes: Note[];
  compact?: boolean;
}

/**
 * Masonry layout: cards keep their natural height. Notes are dealt into
 * columns left-to-right (note i goes to column i % n), so the reading order
 * — and therefore "pinned first" — is preserved across the top row.
 */
export function NoteGrid({ notes, compact, ...actions }: NoteGridProps) {
  const ref = useRef<HTMLDivElement>(null);
  const columnCount = useColumnCount(ref);

  const columns: Note[][] = Array.from({ length: columnCount }, () => []);
  notes.forEach((note, i) => columns[i % columnCount]!.push(note));

  return (
    <div ref={ref} className="flex items-start gap-4" role="list">
      {columns.map((column, i) => (
        <div key={i} className="flex min-w-0 flex-1 flex-col gap-4">
          {column.map((note) => (
            <div key={note.id} role="listitem">
              <NoteCard note={note} compact={compact} {...actions} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
