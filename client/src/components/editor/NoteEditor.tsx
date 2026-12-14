import clsx from 'clsx';
import { Eye, FileDown, PenLine, Pin, RefreshCw, Trash2, X } from 'lucide-react';
import { useId, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { toast } from 'sonner';
import { LIMITS, type Note, type NoteDraft } from '../../types/note';
import { COLOUR_STYLES } from '../../utils/colours';
import { formatDateTime, formatRelative, pluralise, wordCount } from '../../utils/format';
import { applyMarkdownFormat, type MarkdownFormat } from '../../utils/markdownFormat';
import { MarkdownPreview } from '../MarkdownPreview';
import { Button, IconButton } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Modal } from '../ui/Modal';
import { ColourPicker } from './ColourPicker';
import { FormatToolbar } from './FormatToolbar';
import { TagInput } from './TagInput';

const EMPTY_DRAFT: NoteDraft = { title: '', content: '', tags: [], colour: 'default', pinned: false };

function toDraft(note: Note | null): NoteDraft {
  if (!note) return EMPTY_DRAFT;
  const { title, content, tags, colour, pinned } = note;
  return { title, content, tags, colour, pinned };
}

function sameDraft(a: NoteDraft, b: NoteDraft): boolean {
  return (
    a.title === b.title &&
    a.content === b.content &&
    a.colour === b.colour &&
    a.pinned === b.pinned &&
    a.tags.length === b.tags.length &&
    a.tags.every((t, i) => t === b.tags[i])
  );
}

export interface NoteEditorProps {
  /** The note being edited, or null to create a new one. */
  note: Note | null;
  /** Latest version of the same note from the live store (to detect edits from other tabs). */
  liveNote?: Note;
  allTags: string[];
  onSave: (draft: NoteDraft) => Promise<void>;
  onClose: () => void;
  onDelete?: () => void;
  onExportPdf?: (note: Note) => void;
}

export function NoteEditor({ note, liveNote, allTags, onSave, onClose, onDelete, onExportPdf }: NoteEditorProps) {
  const titleId = useId();
  const contentId = useId();
  const titleRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const pendingSelection = useRef<[number, number] | null>(null);

  const [draft, setDraft] = useState<NoteDraft>(() => toDraft(note));
  const [baseline, setBaseline] = useState<NoteDraft>(() => toDraft(note));
  const [baseVersion, setBaseVersion] = useState(note?.updatedAt);
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const [saving, setSaving] = useState(false);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const isNew = note === null;
  const dirty = !sameDraft(draft, baseline);
  const changedElsewhere = !isNew && !saving && liveNote !== undefined && liveNote.updatedAt !== baseVersion;

  // Restore the caret after a toolbar action rewrites the textarea.
  useLayoutEffect(() => {
    if (pendingSelection.current && contentRef.current) {
      const [start, end] = pendingSelection.current;
      contentRef.current.focus();
      contentRef.current.setSelectionRange(start, end);
      pendingSelection.current = null;
    }
  });

  const update = <K extends keyof NoteDraft>(key: K, value: NoteDraft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    if (key === 'title') setTitleError(null);
  };

  const format = (fmt: MarkdownFormat) => {
    const el = contentRef.current;
    if (!el) return;
    const next = applyMarkdownFormat({ value: draft.content, start: el.selectionStart, end: el.selectionEnd }, fmt);
    pendingSelection.current = [next.start, next.end];
    update('content', next.value);
  };

  const loadLatest = () => {
    if (!liveNote) return;
    setDraft(toDraft(liveNote));
    setBaseline(toDraft(liveNote));
    setBaseVersion(liveNote.updatedAt);
    toast.message('Loaded the latest version');
  };

  const requestClose = () => {
    if (dirty && !saving) setConfirmDiscard(true);
    else onClose();
  };

  const save = async (event?: FormEvent) => {
    event?.preventDefault();
    if (saving) return;
    const title = draft.title.trim();
    if (!title) {
      setTitleError('Please give your note a title.');
      setMode('edit');
      titleRef.current?.focus();
      return;
    }
    setSaving(true);
    try {
      await onSave({ ...draft, title });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save the note');
      setSaving(false);
    }
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    const mod = event.ctrlKey || event.metaKey;
    if (mod && (event.key === 's' || event.key === 'Enter')) {
      event.preventDefault();
      void save();
    } else if (mod && event.target === contentRef.current && (event.key === 'b' || event.key === 'i')) {
      event.preventDefault();
      format(event.key === 'b' ? 'bold' : 'italic');
    }
  };

  const exportCurrent = () => {
    if (!note || !onExportPdf) return;
    onExportPdf({ ...note, ...draft, title: draft.title.trim() || note.title });
  };

  return (
    <Modal onClose={requestClose} labelledBy={titleId} initialFocus={isNew ? titleRef : contentRef}>
      <form onSubmit={save} onKeyDown={handleKeyDown} className="flex min-h-0 flex-1 flex-col" noValidate>
        {/* Header */}
        <header className="flex items-center gap-2 border-b border-stone-100 px-4 py-2.5 sm:px-6">
          <span className={clsx('size-2.5 rounded-full', COLOUR_STYLES[draft.colour].dot)} aria-hidden="true" />
          <h2 id={titleId} className="flex-1 truncate text-sm font-medium text-stone-500">
            {isNew ? 'New note' : 'Edit note'}
            {dirty && <span className="ml-2 text-xs font-normal text-amber-600">• Unsaved changes</span>}
          </h2>
          <IconButton label={draft.pinned ? 'Unpin note' : 'Pin note'} active={draft.pinned} aria-pressed={draft.pinned} onClick={() => update('pinned', !draft.pinned)}>
            <Pin className={clsx('size-4', draft.pinned && 'fill-current')} aria-hidden="true" />
          </IconButton>
          {!isNew && onExportPdf && (
            <IconButton label="Export as PDF" onClick={exportCurrent}>
              <FileDown className="size-4" aria-hidden="true" />
            </IconButton>
          )}
          {!isNew && onDelete && (
            <IconButton label="Delete note" onClick={onDelete} className="hover:!bg-red-50 hover:!text-red-600">
              <Trash2 className="size-4" aria-hidden="true" />
            </IconButton>
          )}
          <IconButton label="Close editor" onClick={requestClose}>
            <X className="size-4" aria-hidden="true" />
          </IconButton>
        </header>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-8 sm:py-6">
          {changedElsewhere && (
            <div role="status" className="animate-fade-in-up mb-4 flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
              <span>This note was changed in another tab{liveNote ? ` ${formatRelative(liveNote.updatedAt)}` : ''}.</span>
              <button type="button" onClick={loadLatest} className="inline-flex items-center gap-1.5 self-start font-medium underline-offset-2 hover:underline">
                <RefreshCw className="size-3.5" aria-hidden="true" /> Load latest
              </button>
            </div>
          )}

          <label htmlFor={`${titleId}-input`} className="sr-only">
            Title
          </label>
          <input
            id={`${titleId}-input`}
            ref={titleRef}
            value={draft.title}
            onChange={(e) => update('title', e.target.value)}
            placeholder="Untitled note"
            maxLength={LIMITS.titleMax}
            aria-invalid={titleError ? true : undefined}
            aria-describedby={titleError ? `${titleId}-error` : undefined}
            className="w-full bg-transparent text-2xl font-semibold tracking-tight text-stone-900 placeholder:text-stone-300 focus:outline-none sm:text-[28px]"
            autoComplete="off"
          />
          {titleError && (
            <p id={`${titleId}-error`} className="mt-1 text-sm text-red-600" role="alert">
              {titleError}
            </p>
          )}

          {/* Edit / Preview switch + formatting tools */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-y border-stone-100 py-1.5">
            <div role="tablist" aria-label="Editor mode" className="inline-flex rounded-xl bg-stone-100 p-1">
              {(['edit', 'preview'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={mode === m}
                  aria-controls={`${contentId}-panel`}
                  onClick={() => setMode(m)}
                  className={clsx(
                    'inline-flex min-h-8 items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-all duration-150',
                    mode === m ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500 hover:text-stone-800',
                  )}
                >
                  {m === 'edit' ? <PenLine className="size-3.5" aria-hidden="true" /> : <Eye className="size-3.5" aria-hidden="true" />}
                  {m === 'edit' ? 'Edit' : 'Preview'}
                </button>
              ))}
            </div>
            {mode === 'edit' && <FormatToolbar onFormat={format} />}
          </div>

          <div id={`${contentId}-panel`} role="tabpanel" className="mt-4">
            {mode === 'edit' ? (
              <>
                <label htmlFor={contentId} className="sr-only">
                  Content (Markdown)
                </label>
                <textarea
                  id={contentId}
                  ref={contentRef}
                  value={draft.content}
                  onChange={(e) => update('content', e.target.value)}
                  placeholder={'Start writing… Markdown is supported:\n\n# Heading\n**bold**, _italic_, [links](https://example.com)\n- lists\n```\ncode blocks\n```'}
                  maxLength={LIMITS.contentMax}
                  className="block min-h-[38dvh] w-full resize-y bg-transparent font-mono text-[14px] leading-relaxed text-stone-800 placeholder:text-stone-300 focus:outline-none sm:min-h-72"
                />
              </>
            ) : (
              <div className="min-h-[38dvh] sm:min-h-72">
                <MarkdownPreview content={draft.content} />
              </div>
            )}
          </div>

          <div className="mt-6 grid gap-6 border-t border-stone-100 pt-5 md:grid-cols-[1fr_auto]">
            <TagInput value={draft.tags} onChange={(tags) => update('tags', tags)} suggestions={allTags} />
            <ColourPicker value={draft.colour} onChange={(colour) => update('colour', colour)} />
          </div>

          {note && (
            <p className="mt-6 text-xs text-stone-400">
              Created {formatDateTime(note.createdAt)} · Last updated {formatDateTime(liveNote?.updatedAt ?? note.updatedAt)}
            </p>
          )}
        </div>

        {/* Footer */}
        <footer className="flex items-center justify-between gap-3 border-t border-stone-100 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
          <span className="hidden text-xs text-stone-400 sm:block">
            {pluralise(wordCount(draft.content), 'word')} · <kbd className="font-sans">Ctrl</kbd>+<kbd className="font-sans">S</kbd> to save
          </span>
          <div className="flex flex-1 justify-end gap-2 sm:flex-none">
            <Button onClick={requestClose} className="flex-1 sm:flex-none">
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving} className="flex-1 sm:flex-none">
              {isNew ? 'Create note' : 'Save changes'}
            </Button>
          </div>
        </footer>
      </form>

      {confirmDiscard && (
        <ConfirmDialog
          title="Discard unsaved changes?"
          description="Your edits to this note haven't been saved and will be lost."
          confirmLabel="Discard"
          onCancel={() => setConfirmDiscard(false)}
          onConfirm={() => {
            setConfirmDiscard(false);
            onClose();
          }}
        />
      )}
    </Modal>
  );
}
