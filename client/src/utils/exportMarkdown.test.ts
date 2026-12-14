import { describe, expect, it } from 'vitest';
import { makeNote } from '../test/fixtures';
import { exportFileName, notesToMarkdown } from './exportMarkdown';

describe('notesToMarkdown', () => {
  const exportedAt = new Date('2026-12-14T10:00:00.000Z');

  it('includes a header, every title, tags, dates and verbatim content, separated by rules', () => {
    const a = makeNote({ title: 'Plan', content: '# Heading\n\n- **bold** item\n\n```js\ncode()\n```', tags: ['work', 'q1'], pinned: true });
    const b = makeNote({ title: 'Second', content: '' });
    const md = notesToMarkdown([b, a], exportedAt);

    expect(md.startsWith('# NoteNest export')).toBe(true);
    expect(md).toContain('2 notes');
    expect(md).toContain('## Plan');
    expect(md).toContain('## Second');
    expect(md).toContain('**Tags:** #work #q1');
    expect(md).toContain('**Tags:** _none_');
    expect(md).toContain(`**Created:** ${a.createdAt}`);
    expect(md).toContain(`**Updated:** ${a.updatedAt}`);
    expect(md).toContain('**Pinned:** yes');
    // Markdown formatting is preserved exactly
    expect(md).toContain('# Heading\n\n- **bold** item\n\n```js\ncode()\n```');
    // Pinned note is exported first; notes separated by horizontal rules
    expect(md.indexOf('## Plan')).toBeLessThan(md.indexOf('## Second'));
    expect(md.split('\n---\n')).toHaveLength(3);
  });

  it('keeps titles on a single line', () => {
    const md = notesToMarkdown([makeNote({ title: 'multi\nline   title' })], exportedAt);
    expect(md).toContain('## multi line title');
  });

  it('handles an empty list', () => {
    expect(notesToMarkdown([], exportedAt)).toContain('0 notes');
  });

  it('names the file by date', () => {
    expect(exportFileName(exportedAt)).toBe('notenest-export-2026-12-14.md');
  });
});
