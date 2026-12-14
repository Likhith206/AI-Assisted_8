import { describe, expect, it } from 'vitest';
import { makeNote } from '../test/fixtures';
import { buildNotePdf, markdownToBlocks, toPdfSafe } from './exportPdf';

describe('markdownToBlocks', () => {
  it('converts Markdown structure into layout blocks', () => {
    const blocks = markdownToBlocks(
      ['# Title', 'Some **bold** text and a [link](https://x.dev).', '', '- a', '- b', '', '3. c', '', '> quoted', '', '```', 'code()', '```', '', '---'].join('\n'),
    );
    expect(blocks).toEqual([
      { kind: 'heading', depth: 1, text: 'Title' },
      { kind: 'text', text: 'Some bold text and a link (https://x.dev).', indent: 0, italic: false },
      { kind: 'text', text: 'a', indent: 1, italic: false, marker: '•' },
      { kind: 'text', text: 'b', indent: 1, italic: false, marker: '•' },
      { kind: 'text', text: 'c', indent: 1, italic: false, marker: '3.' },
      { kind: 'text', text: 'quoted', indent: 1, italic: true },
      { kind: 'code', text: 'code()', indent: 0 },
      { kind: 'rule' },
    ]);
  });

  it('marks task list items', () => {
    const blocks = markdownToBlocks('- [x] done\n- [ ] todo');
    expect(blocks.map((b) => (b.kind === 'text' ? b.marker : null))).toEqual(['[x]', '[ ]']);
  });
});

describe('toPdfSafe', () => {
  it('maps smart quotes and replaces characters the PDF font cannot draw', () => {
    expect(toPdfSafe('“hi” it’s café — ok')).toBe('"hi" it\'s café — ok');
    expect(toPdfSafe('emoji 🎉 and 日本')).toBe('emoji ? and ??');
  });
});

describe('buildNotePdf', () => {
  it('produces a valid PDF document', () => {
    const doc = buildNotePdf(makeNote({ title: 'Report', content: '# Hello\n\nWorld', tags: ['work'], pinned: true }));
    const output = doc.output();
    expect(output.startsWith('%PDF-')).toBe(true);
    expect(doc.getNumberOfPages()).toBe(1);
  });

  it('paginates long notes', () => {
    const content = Array.from({ length: 200 }, (_, i) => `Paragraph ${i} with some text.`).join('\n\n');
    const doc = buildNotePdf(makeNote({ title: 'Long', content }));
    expect(doc.getNumberOfPages()).toBeGreaterThan(1);
  });
});
