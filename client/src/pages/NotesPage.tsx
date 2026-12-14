import { CloudOff, Menu, NotebookPen, Pin, Plus, SearchX, X } from 'lucide-react';
import { lazy, Suspense, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { ConnectionStatus } from '../components/ConnectionStatus';
import { EmptyState } from '../components/EmptyState';
import { Logo } from '../components/Logo';
import { NoteGrid } from '../components/NoteGrid';
import { SearchBar } from '../components/SearchBar';
import { SettingsDialog, type Density } from '../components/SettingsDialog';
import { Sidebar, type View } from '../components/Sidebar';
import { SkeletonGrid } from '../components/SkeletonGrid';
import { Button, IconButton } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { useNotes } from '../hooks/useNotes';
import { SORT_OPTIONS, type Note, type NoteDraft, type SortOption } from '../types/note';
import { downloadFile } from '../utils/download';
import { exportFileName, notesToMarkdown } from '../utils/exportMarkdown';
import { countTags, filterNotes } from '../utils/filterNotes';
import { greeting, pluralise } from '../utils/format';

// The editor pulls in the Markdown renderer; load it on first use to keep the initial bundle small.
const NoteEditor = lazy(() => import('../components/editor/NoteEditor').then((m) => ({ default: m.NoteEditor })));

type EditorState = { mode: 'closed' } | { mode: 'create' } | { mode: 'edit'; note: Note };

const isSort = (v: unknown): v is SortOption => SORT_OPTIONS.some((o) => o.value === v);
const isDensity = (v: unknown): v is Density => v === 'comfortable' || v === 'compact';

const todayLabel = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date());

export function NotesPage() {
  const [editor, setEditor] = useState<EditorState>({ mode: 'closed' });
  const editingIdRef = useRef<string | null>(null);
  useEffect(() => {
    editingIdRef.current = editor.mode === 'edit' ? editor.note.id : null;
  }, [editor]);

  const { notes, status, loadError, connection, retry, createNote, updateNote, deleteNote } = useNotes({
    onRemoteDelete: (id) => {
      if (editingIdRef.current === id) {
        setEditor({ mode: 'closed' });
        toast.warning('The note you were editing was deleted in another tab.');
      }
    },
  });

  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [view, setView] = useState<View>('all');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [sort, setSort] = useLocalStorage<SortOption>('notenest:sort', 'updated-desc', isSort);
  const [density, setDensity] = useLocalStorage<Density>('notenest:density', 'comfortable', isDensity);
  const [pendingDelete, setPendingDelete] = useState<Note | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const tagCounts = useMemo(() => countTags(notes), [notes]);
  const allTags = useMemo(() => tagCounts.map((t) => t.tag), [tagCounts]);
  // A selected tag that no longer exists (e.g. its last note was deleted) is ignored.
  const activeTags = useMemo(() => selectedTags.filter((t) => allTags.includes(t)), [selectedTags, allTags]);
  const pinnedCount = useMemo(() => notes.filter((n) => n.pinned).length, [notes]);

  const visible = useMemo(
    () => filterNotes(notes, { query: deferredQuery, tags: activeTags, pinnedOnly: view === 'pinned', sort }),
    [notes, deferredQuery, activeTags, view, sort],
  );
  const pinned = visible.filter((n) => n.pinned);
  const others = visible.filter((n) => !n.pinned);
  const hasFilters = Boolean(query.trim()) || activeTags.length > 0 || view === 'pinned';

  const clearFilters = () => {
    setQuery('');
    setSelectedTags([]);
    setView('all');
  };

  const toggleTag = useCallback((tag: string) => {
    setSelectedTags((tags) => (tags.includes(tag) ? tags.filter((t) => t !== tag) : [...tags, tag]));
  }, []);

  const openCreate = useCallback(() => setEditor({ mode: 'create' }), []);
  const openNote = useCallback((note: Note) => setEditor({ mode: 'edit', note }), []);
  const closeEditor = useCallback(() => setEditor({ mode: 'closed' }), []);

  const handleSave = async (draft: NoteDraft) => {
    if (editor.mode === 'edit') {
      await updateNote(editor.note.id, draft);
      toast.success('Note saved');
    } else {
      await createNote(draft);
      toast.success('Note created');
    }
    closeEditor();
  };

  const togglePin = useCallback(
    async (note: Note) => {
      try {
        await updateNote(note.id, { pinned: !note.pinned });
        toast.success(note.pinned ? 'Note unpinned' : 'Note pinned to the top');
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Could not update the note');
      }
    },
    [updateNote],
  );

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    try {
      await deleteNote(pendingDelete.id);
      toast.success(`Deleted “${pendingDelete.title}”`);
      if (editor.mode === 'edit' && editor.note.id === pendingDelete.id) closeEditor();
      setPendingDelete(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete the note');
    }
  };

  const exportPdf = useCallback(async (note: Note) => {
    try {
      // Loaded on demand: keeps jsPDF out of the initial bundle.
      const { exportNoteAsPdf } = await import('../utils/exportPdf');
      exportNoteAsPdf(note);
      toast.success('PDF downloaded');
    } catch (err) {
      console.error(err);
      toast.error('Could not create the PDF');
    }
  }, []);

  const exportAll = () => {
    if (notes.length === 0) {
      toast.message('There are no notes to export yet.');
      return;
    }
    downloadFile(exportFileName(), notesToMarkdown(notes), 'text/markdown;charset=utf-8');
    toast.success(`Exported ${pluralise(notes.length, 'note')} as Markdown`);
  };

  const anyDialogOpen = editor.mode !== 'closed' || pendingDelete !== null || settingsOpen;

  // Global shortcuts: "/" focuses search, "n" starts a new note.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (anyDialogOpen || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement;
      if (target.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (event.key === '/') {
        event.preventDefault();
        searchRef.current?.focus();
      } else if (event.key === 'n' || event.key === 'N') {
        event.preventDefault();
        openCreate();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [anyDialogOpen, openCreate]);

  const cardActions = {
    onOpen: openNote,
    onTogglePin: togglePin,
    onDelete: setPendingDelete,
    onExportPdf: exportPdf,
    onTagClick: toggleTag,
  };

  const editingLive = editor.mode === 'edit' ? notes.find((n) => n.id === editor.note.id) : undefined;

  return (
    <div className="min-h-dvh">
      <Sidebar
        view={view}
        onViewChange={setView}
        totalCount={notes.length}
        pinnedCount={pinnedCount}
        tags={tagCounts}
        selectedTags={activeTags}
        onToggleTag={toggleTag}
        onClearTags={() => setSelectedTags([])}
        onCreate={openCreate}
        onExportAll={exportAll}
        onOpenSettings={() => setSettingsOpen(true)}
        connection={connection}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="lg:pl-64">
        {/* Mobile top bar */}
        <div className="sticky top-0 z-20 flex items-center gap-2 border-b border-stone-200/70 bg-canvas/85 px-3 py-2 backdrop-blur-md lg:hidden">
          <IconButton label="Open menu" onClick={() => setSidebarOpen(true)} aria-expanded={sidebarOpen} aria-controls="sidebar">
            <Menu className="size-5" aria-hidden="true" />
          </IconButton>
          <div className="flex-1">
            <Logo />
          </div>
          <ConnectionStatus state={connection} compact />
          <IconButton label="New note" onClick={openCreate}>
            <Plus className="size-5" aria-hidden="true" />
          </IconButton>
        </div>

        <main className="mx-auto w-full max-w-7xl px-4 pt-6 pb-16 sm:px-6 lg:px-10 lg:pt-10">
          {/* Welcome */}
          <header className="animate-fade-in-up">
            <p className="text-sm text-stone-500">{todayLabel}</p>
            <h1 className="mt-1 font-serif text-[32px] leading-tight tracking-tight text-stone-900 sm:text-4xl">{greeting()}</h1>
            <p className="mt-2 text-sm text-stone-500">
              {status === 'ready' ? (
                <>
                  You have <span className="font-medium text-stone-800">{pluralise(notes.length, 'note')}</span>
                  {pinnedCount > 0 && <> · {pinnedCount} pinned</>}
                </>
              ) : (
                'Your calm place for ideas, plans and everything in between.'
              )}
            </p>
          </header>

          {/* Toolbar */}
          <div className="mt-6 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:items-center">
            <SearchBar ref={searchRef} value={query} onChange={setQuery} />
            <div className="flex gap-3">
              <label className="sr-only" htmlFor="sort">
                Sort notes
              </label>
              <select
                id="sort"
                value={sort}
                onChange={(e) => setSort(e.target.value as SortOption)}
                className="min-h-11 flex-1 rounded-xl border border-stone-200 bg-white px-3 text-sm text-stone-700 shadow-xs focus:border-violet-400 focus:ring-2 focus:ring-violet-500/20 focus:outline-none sm:flex-none"
              >
                {SORT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <Button variant="primary" icon={<Plus className="size-4" aria-hidden="true" />} onClick={openCreate} className="min-h-11">
                New note
              </Button>
            </div>
          </div>

          {/* Active filters */}
          {hasFilters && (
            <div className="mt-4 flex flex-wrap items-center gap-2 text-sm" aria-live="polite">
              <span className="text-stone-500">
                Showing {visible.length} of {pluralise(notes.length, 'note')}
              </span>
              {view === 'pinned' && <FilterChip label="Pinned only" onRemove={() => setView('all')} />}
              {activeTags.map((tag) => (
                <FilterChip key={tag} label={`#${tag}`} onRemove={() => toggleTag(tag)} />
              ))}
              {query.trim() && <FilterChip label={`“${query.trim()}”`} onRemove={() => setQuery('')} />}
              <button type="button" onClick={clearFilters} className="ml-1 text-stone-500 underline-offset-2 hover:text-stone-900 hover:underline">
                Clear all
              </button>
            </div>
          )}

          {/* Content */}
          <div className="mt-6 sm:mt-8">
            {status === 'loading' && <SkeletonGrid />}

            {status === 'error' && (
              <EmptyState
                icon={<CloudOff className="size-8" aria-hidden="true" />}
                title="Can't reach NoteNest"
                description={loadError ?? 'The server is not responding.'}
                action={<Button onClick={retry}>Try again</Button>}
              />
            )}

            {status === 'ready' && notes.length === 0 && (
              <EmptyState
                icon={<NotebookPen className="size-8" aria-hidden="true" />}
                title="Your nest is empty"
                description="Capture your first idea, to-do list or meeting notes. Markdown, tags and colours are all supported."
                action={
                  <Button variant="primary" icon={<Plus className="size-4" aria-hidden="true" />} onClick={openCreate}>
                    Create your first note
                  </Button>
                }
              />
            )}

            {status === 'ready' && notes.length > 0 && visible.length === 0 && (
              <EmptyState
                icon={view === 'pinned' && !query && activeTags.length === 0 ? <Pin className="size-8" aria-hidden="true" /> : <SearchX className="size-8" aria-hidden="true" />}
                title={view === 'pinned' && !query && activeTags.length === 0 ? 'No pinned notes yet' : 'No matching notes'}
                description={
                  view === 'pinned' && !query && activeTags.length === 0
                    ? 'Pin important notes and they will always appear at the top.'
                    : 'Try a different search term or remove some filters.'
                }
                action={<Button onClick={clearFilters}>Show all notes</Button>}
              />
            )}

            {status === 'ready' && visible.length > 0 && (
              <div className="space-y-8">
                {pinned.length > 0 && (
                  <section aria-labelledby="pinned-heading">
                    {others.length > 0 && <SectionHeading id="pinned-heading" icon={<Pin className="size-3.5" aria-hidden="true" />} label="Pinned" />}
                    {others.length === 0 && <h2 id="pinned-heading" className="sr-only">Pinned notes</h2>}
                    <NoteGrid notes={pinned} compact={density === 'compact'} {...cardActions} />
                  </section>
                )}
                {others.length > 0 && (
                  <section aria-labelledby="others-heading">
                    {pinned.length > 0 ? <SectionHeading id="others-heading" label="Others" /> : <h2 id="others-heading" className="sr-only">Notes</h2>}
                    <NoteGrid notes={others} compact={density === 'compact'} {...cardActions} />
                  </section>
                )}
              </div>
            )}
          </div>
        </main>
      </div>

      {editor.mode !== 'closed' && (
        <Suspense fallback={null}>
        <NoteEditor
          key={editor.mode === 'edit' ? editor.note.id : 'new'}
          note={editor.mode === 'edit' ? editor.note : null}
          liveNote={editingLive}
          allTags={allTags}
          onSave={handleSave}
          onClose={closeEditor}
          onDelete={editor.mode === 'edit' ? () => setPendingDelete(editingLive ?? editor.note) : undefined}
          onExportPdf={exportPdf}
        />
        </Suspense>
      )}

      {pendingDelete && (
        <ConfirmDialog
          title={`Delete “${pendingDelete.title}”?`}
          description="This note will be permanently deleted from every device and tab. This can't be undone."
          onConfirm={confirmDelete}
          onCancel={() => setPendingDelete(null)}
        />
      )}

      {settingsOpen && (
        <SettingsDialog
          sort={sort}
          onSortChange={setSort}
          density={density}
          onDensityChange={setDensity}
          connection={connection}
          noteCount={notes.length}
          onExportAll={exportAll}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}

function SectionHeading({ id, icon, label }: { id: string; icon?: ReactNode; label: string }) {
  return (
    <h2 id={id} className="mb-3 flex items-center gap-1.5 text-xs font-semibold tracking-wider text-stone-400 uppercase">
      {icon}
      {label}
    </h2>
  );
}

function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded-full bg-violet-100 py-1 pr-1 pl-3 text-xs font-medium text-violet-900">
      <span className="truncate">{label}</span>
      <button type="button" onClick={onRemove} aria-label={`Remove filter ${label}`} className="inline-flex size-6 items-center justify-center rounded-full hover:bg-violet-200">
        <X className="size-3" aria-hidden="true" />
      </button>
    </span>
  );
}
