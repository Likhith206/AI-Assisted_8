/** Text plus selection, as read from / written back to a <textarea>. */
export interface TextState {
  value: string;
  start: number;
  end: number;
}

export type MarkdownFormat = 'bold' | 'italic' | 'heading' | 'bullet' | 'numbered' | 'quote' | 'link' | 'code' | 'codeblock';

const INLINE: Partial<Record<MarkdownFormat, { marker: string; placeholder: string }>> = {
  bold: { marker: '**', placeholder: 'bold text' },
  italic: { marker: '_', placeholder: 'italic text' },
  code: { marker: '`', placeholder: 'code' },
};

const LINE_PREFIX: Partial<Record<MarkdownFormat, string>> = {
  heading: '## ',
  bullet: '- ',
  numbered: '1. ',
  quote: '> ',
};

/**
 * Applies a Markdown formatting command to the current selection, the way
 * toolbar buttons in rich editors behave. Pure function, so it's unit tested.
 */
export function applyMarkdownFormat(state: TextState, format: MarkdownFormat): TextState {
  const { value, start, end } = state;
  const selected = value.slice(start, end);

  const inline = INLINE[format];
  if (inline) {
    const { marker, placeholder } = inline;
    // Toggle off when the selection is already wrapped.
    if (value.slice(start - marker.length, start) === marker && value.slice(end, end + marker.length) === marker) {
      return {
        value: value.slice(0, start - marker.length) + selected + value.slice(end + marker.length),
        start: start - marker.length,
        end: end - marker.length,
      };
    }
    const text = selected || placeholder;
    return {
      value: value.slice(0, start) + marker + text + marker + value.slice(end),
      start: start + marker.length,
      end: start + marker.length + text.length,
    };
  }

  const prefix = LINE_PREFIX[format];
  if (prefix) {
    // Expand the selection to whole lines.
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const nextBreak = value.indexOf('\n', end);
    const lineEnd = nextBreak === -1 ? value.length : nextBreak;
    const lines = value.slice(lineStart, lineEnd).split('\n');

    const allPrefixed = lines.every((line, i) => line.startsWith(numberedPrefix(format, prefix, i)));
    const updated = lines.map((line, i) => {
      const p = numberedPrefix(format, prefix, i);
      return allPrefixed ? line.slice(p.length) : p + line;
    });
    const block = updated.join('\n');
    return {
      value: value.slice(0, lineStart) + block + value.slice(lineEnd),
      start: lineStart,
      end: lineStart + block.length,
    };
  }

  if (format === 'link') {
    const text = selected || 'link text';
    const url = 'https://';
    const inserted = `[${text}](${url})`;
    const urlStart = start + text.length + 3;
    return {
      value: value.slice(0, start) + inserted + value.slice(end),
      start: urlStart,
      end: urlStart + url.length,
    };
  }

  // codeblock
  const code = selected || 'code';
  const before = start > 0 && value[start - 1] !== '\n' ? '\n' : '';
  const block = `${before}\`\`\`\n${code}\n\`\`\`\n`;
  const codeStart = start + before.length + 4;
  return {
    value: value.slice(0, start) + block + value.slice(end),
    start: codeStart,
    end: codeStart + code.length,
  };
}

function numberedPrefix(format: MarkdownFormat, prefix: string, index: number): string {
  return format === 'numbered' ? `${index + 1}. ` : prefix;
}
