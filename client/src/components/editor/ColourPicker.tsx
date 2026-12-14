import clsx from 'clsx';
import { Check } from 'lucide-react';
import { NOTE_COLOURS, type NoteColour } from '../../types/note';
import { COLOUR_STYLES } from '../../utils/colours';

interface ColourPickerProps {
  value: NoteColour;
  onChange: (colour: NoteColour) => void;
}

export function ColourPicker({ value, onChange }: ColourPickerProps) {
  return (
    <fieldset>
      <legend className="mb-2 block text-xs font-medium tracking-wide text-stone-500 uppercase">Colour</legend>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Note colour">
        {NOTE_COLOURS.map((colour) => {
          const selected = colour === value;
          const style = COLOUR_STYLES[colour];
          return (
            <button
              key={colour}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={style.label}
              title={style.label}
              onClick={() => onChange(colour)}
              className={clsx(
                'relative inline-flex size-9 items-center justify-center rounded-full border transition-all duration-150 hover:scale-105',
                'focus-visible:ring-2 focus-visible:ring-violet-500/60 focus-visible:ring-offset-2 focus-visible:outline-none',
                style.card,
                selected ? 'ring-2 ring-stone-900 ring-offset-2' : '',
              )}
            >
              <span className={clsx('size-3.5 rounded-full', style.dot)} />
              {selected && <Check className="absolute size-3.5 text-stone-900" strokeWidth={3} aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
