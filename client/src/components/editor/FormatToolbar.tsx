import { Bold, Code, Heading2, Italic, Link, List, ListOrdered, Quote, SquareCode } from 'lucide-react';
import type { ComponentType, SVGProps } from 'react';
import type { MarkdownFormat } from '../../utils/markdownFormat';

const TOOLS: Array<{ format: MarkdownFormat; label: string; icon: ComponentType<SVGProps<SVGSVGElement>> }> = [
  { format: 'heading', label: 'Heading', icon: Heading2 },
  { format: 'bold', label: 'Bold (Ctrl+B)', icon: Bold },
  { format: 'italic', label: 'Italic (Ctrl+I)', icon: Italic },
  { format: 'bullet', label: 'Bulleted list', icon: List },
  { format: 'numbered', label: 'Numbered list', icon: ListOrdered },
  { format: 'quote', label: 'Quote', icon: Quote },
  { format: 'link', label: 'Link', icon: Link },
  { format: 'code', label: 'Inline code', icon: Code },
  { format: 'codeblock', label: 'Code block', icon: SquareCode },
];

export function FormatToolbar({ onFormat }: { onFormat: (format: MarkdownFormat) => void }) {
  return (
    <div role="toolbar" aria-label="Formatting" className="flex flex-wrap items-center gap-0.5">
      {TOOLS.map(({ format, label, icon: Icon }) => (
        <button
          key={format}
          type="button"
          // Keep the textarea's selection: don't steal focus on mousedown.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onFormat(format)}
          aria-label={label}
          title={label}
          className="inline-flex size-9 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-violet-500/60 focus-visible:outline-none"
        >
          <Icon className="size-4" aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
