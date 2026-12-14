import { jsPDF } from 'jspdf';
import type { List, ListItem, PhrasingContent, RootContent } from 'mdast';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import type { Note } from '../types/note';
import { COLOUR_STYLES } from './colours';
import { formatDateTime, slugify } from './format';

/* ------------------------------------------------------------------ */
/* 1. Markdown -> simple layout blocks (pure, unit tested)              */
/* ------------------------------------------------------------------ */

export type PdfBlock =
  | { kind: 'heading'; depth: number; text: string }
  | { kind: 'text'; text: string; indent: number; marker?: string; italic?: boolean }
  | { kind: 'code'; text: string; indent: number }
  | { kind: 'rule' };

function inlineText(nodes: PhrasingContent[]): string {
  return nodes
    .map((node): string => {
      switch (node.type) {
        case 'text':
        case 'inlineCode':
        case 'html':
          return node.value;
        case 'break':
          return '\n';
        case 'image':
          return `[image: ${node.alt || node.url}]`;
        case 'link': {
          const label = inlineText(node.children);
          return label && label !== node.url ? `${label} (${node.url})` : node.url;
        }
        default:
          return 'children' in node ? inlineText(node.children as PhrasingContent[]) : '';
      }
    })
    .join('');
}

function listBlocks(list: List, indent: number): PdfBlock[] {
  const start = list.start ?? 1;
  return list.children.flatMap((item: ListItem, i) => {
    let marker = list.ordered ? `${start + i}.` : '•';
    if (typeof item.checked === 'boolean') marker = item.checked ? '[x]' : '[ ]';
    return item.children.flatMap((child, childIndex) => {
      const blocks = toBlocks(child, indent + 1);
      // Only the first paragraph of an item carries the bullet / number.
      if (childIndex === 0 && blocks[0]?.kind === 'text') blocks[0] = { ...blocks[0], marker };
      return blocks;
    });
  });
}

function toBlocks(node: RootContent, indent = 0, italic = false): PdfBlock[] {
  switch (node.type) {
    case 'heading':
      return [{ kind: 'heading', depth: node.depth, text: inlineText(node.children) }];
    case 'paragraph':
      return [{ kind: 'text', text: inlineText(node.children), indent, italic }];
    case 'list':
      return listBlocks(node, indent);
    case 'code':
      return [{ kind: 'code', text: node.value, indent }];
    case 'blockquote':
      return node.children.flatMap((child) => toBlocks(child, indent + 1, true));
    case 'thematicBreak':
      return [{ kind: 'rule' }];
    case 'html':
      return [{ kind: 'text', text: node.value, indent, italic }];
    case 'table':
      return node.children.map((row) => ({
        kind: 'text' as const,
        text: row.children.map((cell) => inlineText(cell.children)).join('  |  '),
        indent,
      }));
    default:
      return [];
  }
}

export function markdownToBlocks(markdown: string): PdfBlock[] {
  const tree = unified().use(remarkParse).use(remarkGfm).parse(markdown);
  return tree.children.flatMap((node) => toBlocks(node));
}

/**
 * The built-in PDF fonts only cover Windows-1252. Map common typography to
 * equivalents and replace anything else (emoji, CJK…) so it can't corrupt the
 * layout.
 */
const WIN_ANSI_EXTRAS = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
export function toPdfSafe(text: string): string {
  return text
    .replace(/\t/g, '    ')
    .replace(/[\u{2018}\u{2019}]/gu, "'")
    .replace(/[\u{201C}\u{201D}]/gu, '"')
    // keep newline, printable ASCII (0x20-0x7E) and Latin-1 (0xA0-0xFF)
    .replace(/[^\n\x20-\x7e\xa0-\xff]/gu, (ch) => (WIN_ANSI_EXTRAS.includes(ch) ? ch : '?'));
}

/* ------------------------------------------------------------------ */
/* 2. Layout with jsPDF                                                 */
/* ------------------------------------------------------------------ */

const PAGE = { margin: 56, indentStep: 16 };
const INK = { text: [41, 37, 36], muted: [120, 113, 108], rule: [231, 229, 228], codeBg: [245, 245, 244] } as const;
const HEADING_SIZES: Record<number, number> = { 1: 18, 2: 15, 3: 13, 4: 12, 5: 11, 6: 11 };

function hexToRgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function buildNotePdf(note: Note): jsPDF {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const contentWidth = pageWidth - PAGE.margin * 2;
  const bottom = pageHeight - PAGE.margin;
  let y = PAGE.margin;

  const ensureSpace = (height: number) => {
    if (y + height > bottom) {
      doc.addPage();
      y = PAGE.margin;
    }
  };

  const write = (
    text: string,
    opts: { size: number; style?: 'normal' | 'bold' | 'italic'; font?: string; x?: number; width?: number; color?: readonly number[] },
  ) => {
    const x = opts.x ?? PAGE.margin;
    const width = opts.width ?? contentWidth;
    doc.setFont(opts.font ?? 'helvetica', opts.style ?? 'normal');
    doc.setFontSize(opts.size);
    const [r, g, b] = opts.color ?? INK.text;
    doc.setTextColor(r!, g!, b!);
    const lineHeight = opts.size * 1.45;
    const lines = doc.splitTextToSize(toPdfSafe(text), width) as string[];
    for (const line of lines) {
      ensureSpace(lineHeight);
      doc.text(line, x, y + opts.size);
      y += lineHeight;
    }
  };

  // Header: colour band, title, dates, tags.
  doc.setFillColor(...hexToRgb(COLOUR_STYLES[note.colour].hex));
  doc.rect(0, 0, pageWidth, 6, 'F');

  write(note.title, { size: 22, style: 'bold' });
  y += 4;
  const meta = [`Created ${formatDateTime(note.createdAt)}`, `Updated ${formatDateTime(note.updatedAt)}`];
  if (note.pinned) meta.push('Pinned');
  write(meta.join('   ·   '), { size: 9, color: INK.muted });
  if (note.tags.length) {
    write(note.tags.map((t) => `#${t}`).join('   '), { size: 9, style: 'bold', color: [109, 40, 217] });
  }
  y += 10;
  doc.setDrawColor(...INK.rule);
  doc.line(PAGE.margin, y, pageWidth - PAGE.margin, y);
  y += 16;

  // Body
  const blocks = markdownToBlocks(note.content);
  if (blocks.length === 0) write('(This note has no content.)', { size: 11, style: 'italic', color: INK.muted });

  for (const block of blocks) {
    switch (block.kind) {
      case 'heading':
        y += 6;
        ensureSpace(40);
        write(block.text, { size: HEADING_SIZES[block.depth] ?? 11, style: 'bold' });
        y += 4;
        break;

      case 'text': {
        const x = PAGE.margin + block.indent * PAGE.indentStep;
        if (block.marker) {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(11);
          doc.setTextColor(...INK.muted);
          ensureSpace(16);
          doc.text(block.marker, x - 4, y + 11, { align: 'right' });
        }
        write(block.text, { size: 11, style: block.italic ? 'italic' : 'normal', x, width: contentWidth - (x - PAGE.margin) });
        y += 6;
        break;
      }

      case 'code': {
        const x = PAGE.margin + block.indent * PAGE.indentStep;
        const width = contentWidth - (x - PAGE.margin);
        doc.setFont('courier', 'normal');
        doc.setFontSize(9.5);
        const lines = doc.splitTextToSize(toPdfSafe(block.text), width - 16) as string[];
        const lineHeight = 9.5 * 1.4;
        y += 2;
        for (const line of lines) {
          ensureSpace(lineHeight);
          doc.setFillColor(...INK.codeBg);
          doc.rect(x, y, width, lineHeight, 'F');
          doc.setTextColor(...INK.text);
          doc.text(line, x + 8, y + 10);
          y += lineHeight;
        }
        y += 10;
        break;
      }

      case 'rule':
        ensureSpace(20);
        y += 6;
        doc.setDrawColor(...INK.rule);
        doc.line(PAGE.margin, y, pageWidth - PAGE.margin, y);
        y += 12;
        break;
    }
  }

  // Footer on every page.
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...INK.muted);
    doc.text('NoteNest', PAGE.margin, pageHeight - 28);
    doc.text(`Page ${page} of ${pages}`, pageWidth - PAGE.margin, pageHeight - 28, { align: 'right' });
  }

  doc.setProperties({ title: note.title, subject: 'NoteNest note', creator: 'NoteNest' });
  return doc;
}

export function exportNoteAsPdf(note: Note): void {
  buildNotePdf(note).save(`${slugify(note.title)}.pdf`);
}
