import clsx from 'clsx';
import { FileDown, Pencil, Pin, Trash2 } from 'lucide-react';
import { memo, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import type { Note } from '../types/note';
import { COLOUR_STYLES } from '../utils/colours';
import { formatDateTime, formatRelative } from '../utils/format';
import { markdownToPlainText } from '../utils/markdownText';

export interface NoteCardActions {
  onOpen: (note: Note) => void;
  onTogglePin: (note: Note) => void;
  onDelete: (note: Note) => void;
  onExportPdf: (note: Note) => void;
  onTagClick: (tag: string) => void;
}

interface NoteCardProps extends NoteCardActions {
  note: Note;
  compact?: boolean;
}

function stop(handler: () => void) {
  return (event: MouseEvent) => {
    event.stopPropagation();
    handler();
  };
}

/** Card in the notes grid. Clicking anywhere (or Enter/Space) opens the editor. */
export const NoteCard = memo(function NoteCard({ note, compact, onOpen, onTogglePin, onDelete, onExportPdf, onTagClick }: NoteCardProps) {
  const colour = COLOUR_STYLES[note.colour];
  const preview = markdownToPlainText(note.content);
  const edited = note.updatedAt !== note.createdAt;

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onOpen(note);
    }
  };

  return (
    <article
      tabIndex={0}
      aria-label={`Open note: ${note.title}`}
      onClick={() => onOpen(note)}
      onKeyDown={handleKeyDown}
      className={clsx(
        'group animate-fade-in-up relative flex cursor-pointer flex-col rounded-2xl border p-4 sm:p-5',
        'shadow-[0_1px_2px_rgba(28,25,23,0.04)] transition-all duration-200 ease-out',
        'hover:-translate-y-0.5 hover:shadow-[0_8px_24px_-8px_rgba(28,25,23,0.18)]',
        'focus-visible:ring-2 focus-visible:ring-violet-500/60 focus-visible:outline-none',
        colour.card,
      )}
    >
      <div className="flex items-start gap-2">
        <h3 className="min-w-0 flex-1 pt-1.5 text-[15px] leading-snug font-semibold break-words text-stone-900">{note.title}</h3>
        <button
          type="button"
          onClick={stop(() => onTogglePin(note))}
          aria-label={note.pinned ? `Unpin ${note.title}` : `Pin ${note.title}`}
          aria-pressed={note.pinned}
          title={note.pinned ? 'Unpin' : 'Pin to top'}
          className={clsx(
            '-mt-1 -mr-2 inline-flex size-9 shrink-0 items-center justify-center rounded-xl transition-all duration-150',
            'focus-visible:ring-2 focus-visible:ring-violet-500/60 focus-visible:outline-none',
            note.pinned
              ? 'text-stone-900 hover:bg-stone-900/5'
              : 'text-stone-400 hover:bg-stone-900/5 hover:text-stone-900 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:opacity-100',
          )}
        >
          {note.pinned ? <Pin className="size-4 fill-current" aria-hidden="true" /> : <Pin className="size-4" aria-hidden="true" />}
        </button>
      </div>

      {preview && (
        <p className={clsx('mt-1.5 text-sm leading-relaxed break-words whitespace-pre-line text-stone-600', compact ? 'line-clamp-3' : 'line-clamp-[9]')}>
          {preview}
        </p>
      )}

      {note.tags.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Tags">
          {note.tags.map((tag) => (
            <li key={tag}>
              <button
                type="button"
                onClick={stop(() => onTagClick(tag))}
                className="max-w-full truncate rounded-full bg-stone-900/[0.05] px-2.5 py-1 text-xs font-medium text-stone-600 transition-colors hover:bg-stone-900/10 hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-violet-500/60 focus-visible:outline-none"
                title={`Filter by #${tag}`}
              >
                #{tag}
              </button>
            </li>
          ))}
        </ul>
      )}

      <footer className="mt-3 flex min-h-9 items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2 text-xs text-stone-500" title={`Created ${formatDateTime(note.createdAt)}\nUpdated ${formatDateTime(note.updatedAt)}`}>
          <span className={clsx('size-2.5 shrink-0 rounded-full ring-2 ring-white/80', colour.dot)} aria-label={`${colour.label} colour`} role="img" />
          <time dateTime={note.updatedAt} className="truncate">
            {edited ? 'Edited' : 'Created'} {formatRelative(note.updatedAt)}
          </time>
        </span>

        <div className="-mr-2 flex items-center transition-opacity duration-150 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:opacity-100">
          <CardAction label={`Edit ${note.title}`} tooltip="Edit" onClick={stop(() => onOpen(note))}>
            <Pencil className="size-4" aria-hidden="true" />
          </CardAction>
          <CardAction label={`Export ${note.title} as PDF`} tooltip="Export as PDF" onClick={stop(() => onExportPdf(note))}>
            <FileDown className="size-4" aria-hidden="true" />
          </CardAction>
          <CardAction label={`Delete ${note.title}`} tooltip="Delete" onClick={stop(() => onDelete(note))} danger>
            <Trash2 className="size-4" aria-hidden="true" />
          </CardAction>
        </div>
      </footer>
    </article>
  );
});

interface CardActionProps {
  label: string;
  tooltip: string;
  onClick: (e: MouseEvent) => void;
  danger?: boolean;
  children: ReactNode;
}

function CardAction({ label, tooltip, onClick, danger, children }: CardActionProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={tooltip}
      className={clsx(
        'inline-flex size-9 items-center justify-center rounded-xl text-stone-500 transition-colors duration-150',
        'focus-visible:ring-2 focus-visible:ring-violet-500/60 focus-visible:outline-none',
        danger ? 'hover:bg-red-50 hover:text-red-600' : 'hover:bg-stone-900/5 hover:text-stone-900',
      )}
    >
      {children}
    </button>
  );
}
