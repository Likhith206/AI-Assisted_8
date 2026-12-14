import clsx from 'clsx';
import { Download, Hash, NotebookText, Pin, Plus, Settings, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useMediaQuery } from '../hooks/useMediaQuery';
import type { ConnectionState } from '../types/events';
import { ConnectionStatus } from './ConnectionStatus';
import { Logo } from './Logo';
import { Button, IconButton } from './ui/Button';

export type View = 'all' | 'pinned';

interface SidebarProps {
  view: View;
  onViewChange: (view: View) => void;
  totalCount: number;
  pinnedCount: number;
  tags: Array<{ tag: string; count: number }>;
  selectedTags: string[];
  onToggleTag: (tag: string) => void;
  onClearTags: () => void;
  onCreate: () => void;
  onExportAll: () => void;
  onOpenSettings: () => void;
  connection: ConnectionState;
  /** Mobile drawer state. */
  open: boolean;
  onClose: () => void;
}

function NavItem({ active, icon, label, count, onClick }: { active: boolean; icon: ReactNode; label: string; count: number; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={clsx(
        'flex min-h-10 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors duration-150',
        'focus-visible:ring-2 focus-visible:ring-violet-500/60 focus-visible:outline-none',
        active ? 'bg-white text-stone-900 shadow-sm ring-1 ring-stone-200/70' : 'text-stone-600 hover:bg-stone-900/[0.04] hover:text-stone-900',
      )}
    >
      {icon}
      <span className="flex-1 text-left">{label}</span>
      <span className="text-xs text-stone-400 tabular-nums">{count}</span>
    </button>
  );
}

export function Sidebar(props: SidebarProps) {
  const { view, onViewChange, totalCount, pinnedCount, tags, selectedTags, onToggleTag, onClearTags, onCreate, onExportAll, onOpenSettings, connection, open, onClose } = props;
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const hidden = !open && !isDesktop;

  // On mobile, picking something also closes the drawer.
  const thenClose = (fn: () => void) => () => {
    fn();
    onClose();
  };

  return (
    <>
      {/* Mobile backdrop */}
      <div
        className={clsx('fixed inset-0 z-40 bg-stone-900/30 backdrop-blur-[2px] transition-opacity duration-200 lg:hidden', open ? 'opacity-100' : 'pointer-events-none opacity-0')}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        id="sidebar"
        aria-label="Sidebar"
        // Off-canvas on mobile: make it unfocusable while hidden.
        inert={hidden}
        onKeyDown={(e) => e.key === 'Escape' && onClose()}
        className={clsx(
          'fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r border-stone-200/70 bg-[#efede8] transition-transform duration-300 ease-out lg:z-30 lg:w-64 lg:translate-x-0',
          open ? 'translate-x-0 shadow-2xl lg:shadow-none' : '-translate-x-full',
        )}
      >
        <div className="flex items-center justify-between px-5 pt-5 pb-4">
          <Logo />
          <IconButton label="Close menu" onClick={onClose} className="lg:hidden">
            <X className="size-4" aria-hidden="true" />
          </IconButton>
        </div>

        <div className="px-4">
          <Button variant="primary" icon={<Plus className="size-4" aria-hidden="true" />} onClick={thenClose(onCreate)} className="w-full">
            New note
          </Button>
        </div>

        <nav className="mt-5 flex-1 overflow-y-auto px-3 pb-4" aria-label="Notes">
          <div className="space-y-0.5">
            <NavItem active={view === 'all'} icon={<NotebookText className="size-4" aria-hidden="true" />} label="All notes" count={totalCount} onClick={thenClose(() => onViewChange('all'))} />
            <NavItem active={view === 'pinned'} icon={<Pin className="size-4" aria-hidden="true" />} label="Pinned" count={pinnedCount} onClick={thenClose(() => onViewChange('pinned'))} />
          </div>

          <div className="mt-6 flex items-center justify-between px-3">
            <h2 className="text-xs font-semibold tracking-wider text-stone-400 uppercase">Tags</h2>
            {selectedTags.length > 0 && (
              <button type="button" onClick={onClearTags} className="rounded px-1 text-xs text-stone-500 hover:text-stone-900">
                Clear
              </button>
            )}
          </div>
          {tags.length === 0 ? (
            <p className="mt-2 px-3 text-xs leading-relaxed text-stone-400">Tags you add to notes will appear here.</p>
          ) : (
            <ul className="mt-1.5 space-y-0.5">
              {tags.map(({ tag, count }) => {
                const active = selectedTags.includes(tag);
                return (
                  <li key={tag}>
                    <button
                      type="button"
                      onClick={() => onToggleTag(tag)}
                      aria-pressed={active}
                      className={clsx(
                        'flex min-h-9 w-full items-center gap-2.5 rounded-xl px-3 text-sm transition-colors duration-150',
                        'focus-visible:ring-2 focus-visible:ring-violet-500/60 focus-visible:outline-none',
                        active ? 'bg-violet-100 font-medium text-violet-900' : 'text-stone-600 hover:bg-stone-900/[0.04] hover:text-stone-900',
                      )}
                    >
                      <Hash className={clsx('size-3.5 shrink-0', active ? 'text-violet-500' : 'text-stone-400')} aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate text-left">{tag}</span>
                      <span className="text-xs text-stone-400 tabular-nums">{count}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </nav>

        {/* Settings section */}
        <div className="border-t border-stone-200/70 px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onExportAll}
            className="flex min-h-10 w-full items-center gap-3 rounded-xl px-3 text-sm text-stone-600 transition-colors hover:bg-stone-900/[0.04] hover:text-stone-900"
          >
            <Download className="size-4" aria-hidden="true" /> Export all (.md)
          </button>
          <button
            type="button"
            onClick={thenClose(onOpenSettings)}
            className="flex min-h-10 w-full items-center gap-3 rounded-xl px-3 text-sm text-stone-600 transition-colors hover:bg-stone-900/[0.04] hover:text-stone-900"
          >
            <Settings className="size-4" aria-hidden="true" /> Settings
          </button>
          <div className="mt-2 px-3">
            <ConnectionStatus state={connection} />
          </div>
        </div>
      </aside>
    </>
  );
}
