import { Search, X } from 'lucide-react';
import type { Ref } from 'react';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  ref?: Ref<HTMLInputElement>;
}

export function SearchBar({ value, onChange, ref }: SearchBarProps) {
  return (
    <div className="relative min-w-0 flex-1">
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-stone-400" aria-hidden="true" />
      <input
        ref={ref}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && value) {
            e.stopPropagation();
            onChange('');
          }
        }}
        placeholder="Search notes…"
        aria-label="Search notes by title or content"
        className="peer min-h-11 w-full rounded-xl border border-stone-200 bg-white pr-16 pl-10 text-[15px] text-stone-900 shadow-xs transition-colors placeholder:text-stone-400 focus:border-violet-400 focus:ring-2 focus:ring-violet-500/20 focus:outline-none sm:text-sm [&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute top-1/2 right-1.5 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-100 hover:text-stone-700"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      ) : (
        <kbd className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded-md border border-stone-200 bg-stone-50 px-1.5 text-xs text-stone-400 peer-focus:hidden sm:block">
          /
        </kbd>
      )}
    </div>
  );
}
