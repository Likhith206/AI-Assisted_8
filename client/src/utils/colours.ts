import type { NoteColour } from '../types/note';

interface ColourStyle {
  label: string;
  /** Card background + border. Full class strings so Tailwind can see them. */
  card: string;
  /** Swatch / indicator dot. */
  dot: string;
  /** Accent used in PDF export (RGB hex). */
  hex: string;
}

export const COLOUR_STYLES: Record<NoteColour, ColourStyle> = {
  default: { label: 'Default', card: 'bg-white border-stone-200/80', dot: 'bg-stone-300', hex: '#a8a29e' },
  rose: { label: 'Rose', card: 'bg-rose-50 border-rose-200/80', dot: 'bg-rose-400', hex: '#fb7185' },
  amber: { label: 'Amber', card: 'bg-amber-50 border-amber-200/80', dot: 'bg-amber-400', hex: '#fbbf24' },
  lime: { label: 'Lime', card: 'bg-lime-50 border-lime-200/80', dot: 'bg-lime-400', hex: '#a3e635' },
  emerald: { label: 'Emerald', card: 'bg-emerald-50 border-emerald-200/80', dot: 'bg-emerald-400', hex: '#34d399' },
  sky: { label: 'Sky', card: 'bg-sky-50 border-sky-200/80', dot: 'bg-sky-400', hex: '#38bdf8' },
  violet: { label: 'Violet', card: 'bg-violet-50 border-violet-200/80', dot: 'bg-violet-400', hex: '#a78bfa' },
  slate: { label: 'Slate', card: 'bg-slate-100 border-slate-300/80', dot: 'bg-slate-500', hex: '#64748b' },
};
