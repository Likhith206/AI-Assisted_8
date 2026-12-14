import { describe, expect, it } from 'vitest';
import { applyMarkdownFormat } from './markdownFormat';

describe('applyMarkdownFormat', () => {
  it('wraps the selection in bold and keeps it selected', () => {
    const r = applyMarkdownFormat({ value: 'make me bold', start: 8, end: 12 }, 'bold');
    expect(r.value).toBe('make me **bold**');
    expect(r.value.slice(r.start, r.end)).toBe('bold');
  });

  it('toggles bold off when already wrapped', () => {
    const r = applyMarkdownFormat({ value: 'make me **bold**', start: 10, end: 14 }, 'bold');
    expect(r.value).toBe('make me bold');
  });

  it('inserts a placeholder when nothing is selected', () => {
    const r = applyMarkdownFormat({ value: '', start: 0, end: 0 }, 'italic');
    expect(r.value).toBe('_italic text_');
    expect(r.value.slice(r.start, r.end)).toBe('italic text');
  });

  it('prefixes every selected line for lists and toggles back', () => {
    const value = 'one\ntwo\nthree';
    const bulleted = applyMarkdownFormat({ value, start: 0, end: value.length }, 'bullet');
    expect(bulleted.value).toBe('- one\n- two\n- three');
    expect(applyMarkdownFormat(bulleted, 'bullet').value).toBe(value);

    const numbered = applyMarkdownFormat({ value, start: 0, end: value.length }, 'numbered');
    expect(numbered.value).toBe('1. one\n2. two\n3. three');
  });

  it('turns the current line into a heading', () => {
    const r = applyMarkdownFormat({ value: 'intro\ntitle here\nbody', start: 8, end: 8 }, 'heading');
    expect(r.value).toBe('intro\n## title here\nbody');
  });

  it('inserts a link with the URL selected', () => {
    const r = applyMarkdownFormat({ value: 'see docs', start: 4, end: 8 }, 'link');
    expect(r.value).toBe('see [docs](https://)');
    expect(r.value.slice(r.start, r.end)).toBe('https://');
  });

  it('wraps a code block on its own lines', () => {
    const r = applyMarkdownFormat({ value: 'text', start: 4, end: 4 }, 'codeblock');
    expect(r.value).toBe('text\n```\ncode\n```\n');
    expect(r.value.slice(r.start, r.end)).toBe('code');
  });
});
