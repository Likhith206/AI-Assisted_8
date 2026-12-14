import type { Note } from '../types/note';
import { sortNotes } from './filterNotes';

const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim();

/** One note as a Markdown section. Content is included verbatim. */
export function noteToMarkdown(note: Note): string {
  const meta = [
    `- **Tags:** ${note.tags.length ? note.tags.map((t) => `#${t}`).join(' ') : '_none_'}`,
    `- **Created:** ${note.createdAt}`,
    `- **Updated:** ${note.updatedAt}`,
    `- **Colour:** ${note.colour}`,
    `- **Pinned:** ${note.pinned ? 'yes' : 'no'}`,
  ].join('\n');

  const content = note.content.replace(/\r\n?/g, '\n').trimEnd();
  return `## ${oneLine(note.title)}\n\n${meta}\n\n${content || '_(no content)_'}\n`;
}

/**
 * All notes in a single Markdown document: a header, then each note
 * (pinned first, most recently updated next) separated by horizontal rules.
 */
export function notesToMarkdown(notes: readonly Note[], exportedAt: Date = new Date()): string {
  const header = [
    '# NoteNest export',
    '',
    `_Exported ${exportedAt.toISOString()} · ${notes.length} ${notes.length === 1 ? 'note' : 'notes'}_`,
  ].join('\n');

  if (notes.length === 0) return `${header}\n`;

  const sections = sortNotes(notes, 'updated-desc').map(noteToMarkdown);
  return `${header}\n\n---\n\n${sections.join('\n---\n\n')}`;
}

export function exportFileName(date: Date = new Date()): string {
  return `notenest-export-${date.toISOString().slice(0, 10)}.md`;
}
