import { Hash, X } from 'lucide-react';
import { useId, useState, type KeyboardEvent } from 'react';
import { LIMITS } from '../../types/note';
import { normaliseTag } from '../../utils/tags';

interface TagInputProps {
  value: string[];
  onChange: (tags: string[]) => void;
  /** Existing tags across all notes, offered as suggestions. */
  suggestions: string[];
}

/** Chip-style tag editor: Enter, comma or Tab adds; Backspace on empty removes the last tag. */
export function TagInput({ value, onChange, suggestions }: TagInputProps) {
  const [draft, setDraft] = useState('');
  const inputId = useId();
  const listId = useId();

  const pending = normaliseTag(draft);
  const matches = suggestions.filter((t) => !value.includes(t) && (!pending || t.startsWith(pending))).slice(0, 6);
  const atLimit = value.length >= LIMITS.tagsMax;

  const add = (raw: string) => {
    const tag = normaliseTag(raw);
    if (tag && !value.includes(tag) && !atLimit) onChange([...value, tag]);
    setDraft('');
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if ((event.key === 'Enter' || event.key === ',' || (event.key === 'Tab' && pending)) && !event.nativeEvent.isComposing) {
      if (event.key !== 'Tab' || pending) event.preventDefault();
      add(draft);
    } else if (event.key === 'Backspace' && !draft && value.length) {
      onChange(value.slice(0, -1));
    }
  };

  return (
    <div>
      <label htmlFor={inputId} className="mb-2 block text-xs font-medium tracking-wide text-stone-500 uppercase">
        Tags
      </label>
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-2 py-1.5 transition-colors focus-within:border-violet-400 focus-within:ring-2 focus-within:ring-violet-500/20">
        {value.map((tag) => (
          <span key={tag} className="animate-scale-in inline-flex max-w-full items-center gap-1 rounded-full bg-stone-100 py-1 pr-1 pl-2.5 text-xs font-medium text-stone-700">
            <span className="truncate">#{tag}</span>
            <button
              type="button"
              onClick={() => onChange(value.filter((t) => t !== tag))}
              className="inline-flex size-5 items-center justify-center rounded-full text-stone-400 hover:bg-stone-200 hover:text-stone-700"
              aria-label={`Remove tag ${tag}`}
            >
              <X className="size-3" aria-hidden="true" />
            </button>
          </span>
        ))}
        <input
          id={inputId}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => pending && add(draft)}
          disabled={atLimit}
          maxLength={LIMITS.tagMax + 1}
          placeholder={atLimit ? `Up to ${LIMITS.tagsMax} tags` : value.length ? 'Add another…' : 'Add a tag and press Enter'}
          className="min-h-8 min-w-32 flex-1 bg-transparent px-1 text-sm text-stone-800 placeholder:text-stone-400 focus:outline-none disabled:cursor-not-allowed"
          aria-describedby={matches.length ? listId : undefined}
          autoComplete="off"
          enterKeyHint="done"
        />
      </div>
      {matches.length > 0 && (
        <div id={listId} className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-stone-400">Suggestions:</span>
          {matches.map((tag) => (
            <button
              key={tag}
              type="button"
              // mousedown keeps focus in the input so onBlur doesn't add the half-typed draft first
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => add(tag)}
              className="inline-flex items-center gap-0.5 rounded-full border border-dashed border-stone-300 px-2 py-0.5 text-xs text-stone-600 hover:border-stone-400 hover:bg-stone-50"
            >
              <Hash className="size-3" aria-hidden="true" />
              {tag}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
