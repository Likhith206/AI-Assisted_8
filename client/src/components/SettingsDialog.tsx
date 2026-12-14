import clsx from 'clsx';
import { Download, X } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import type { ConnectionState } from '../types/events';
import { SORT_OPTIONS, type SortOption } from '../types/note';
import { ConnectionStatus } from './ConnectionStatus';
import { Button, IconButton } from './ui/Button';
import { Modal } from './ui/Modal';

export type Density = 'comfortable' | 'compact';

interface SettingsDialogProps {
  sort: SortOption;
  onSortChange: (sort: SortOption) => void;
  density: Density;
  onDensityChange: (density: Density) => void;
  connection: ConnectionState;
  noteCount: number;
  onExportAll: () => void;
  onClose: () => void;
}

const SHORTCUTS: Array<[keys: string, action: string]> = [
  ['N', 'New note'],
  ['/', 'Focus search'],
  ['Ctrl + S', 'Save note (in editor)'],
  ['Ctrl + B / I', 'Bold / italic (in editor)'],
  ['Esc', 'Close dialog'],
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-stone-100 py-5 first:border-t-0 first:pt-0">
      <h3 className="mb-3 text-xs font-semibold tracking-wider text-stone-400 uppercase">{title}</h3>
      {children}
    </section>
  );
}

export function SettingsDialog({ sort, onSortChange, density, onDensityChange, connection, noteCount, onExportAll, onClose }: SettingsDialogProps) {
  const titleId = useId();
  const sortId = useId();

  return (
    <Modal onClose={onClose} labelledBy={titleId}>
      <header className="flex items-center justify-between border-b border-stone-100 px-6 py-3">
        <h2 id={titleId} className="text-base font-semibold text-stone-900">
          Settings
        </h2>
        <IconButton label="Close settings" onClick={onClose}>
          <X className="size-4" aria-hidden="true" />
        </IconButton>
      </header>

      <div className="overflow-y-auto px-6 py-5">
        <Section title="Display">
          <div className="space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <label htmlFor={sortId} className="text-sm text-stone-700">
                Default sort order
              </label>
              <select
                id={sortId}
                value={sort}
                onChange={(e) => onSortChange(e.target.value as SortOption)}
                className="min-h-10 rounded-xl border border-stone-200 bg-white px-3 text-sm text-stone-800 focus:border-violet-400 focus:ring-2 focus:ring-violet-500/20 focus:outline-none"
              >
                {SORT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-sm text-stone-700" id={`${sortId}-density`}>
                Card preview
              </span>
              <div role="radiogroup" aria-labelledby={`${sortId}-density`} className="inline-flex self-start rounded-xl bg-stone-100 p-1">
                {(['comfortable', 'compact'] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    role="radio"
                    aria-checked={density === d}
                    onClick={() => onDensityChange(d)}
                    className={clsx('min-h-8 rounded-lg px-3 text-sm font-medium capitalize transition-all', density === d ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500 hover:text-stone-800')}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </Section>

        <Section title="Data">
          <p className="text-sm leading-relaxed text-stone-600">
            Your {noteCount === 1 ? 'note is' : `${noteCount} notes are`} stored in a SQLite database on the NoteNest server and synchronised live across every open tab.
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <ConnectionStatus state={connection} />
            <Button icon={<Download className="size-4" aria-hidden="true" />} onClick={onExportAll}>
              Export all as Markdown
            </Button>
          </div>
        </Section>

        <Section title="Keyboard shortcuts">
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
            {SHORTCUTS.map(([keys, action]) => (
              <div key={keys} className="contents">
                <dt>
                  <kbd className="rounded-md border border-stone-200 bg-stone-50 px-1.5 py-0.5 font-sans text-xs text-stone-600 shadow-xs">{keys}</kbd>
                </dt>
                <dd className="text-stone-600">{action}</dd>
              </div>
            ))}
          </dl>
        </Section>
      </div>
    </Modal>
  );
}
