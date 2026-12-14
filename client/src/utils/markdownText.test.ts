import { describe, expect, it } from 'vitest';
import { markdownToPlainText } from './markdownText';

describe('markdownToPlainText', () => {
  it('strips Markdown syntax for card previews', () => {
    expect(markdownToPlainText('## Goals\n- **Ship** it\n- _Polish_\n\n> quote\n\n`code`')).toBe('Goals\n• Ship it\n• Polish\n\nquote\n\ncode');
  });

  it('keeps link text, including URLs with parentheses', () => {
    expect(markdownToPlainText('[docs](https://x.dev) and [click me](javascript:alert(1))')).toBe('docs and click me');
  });

  it('keeps raw HTML as literal text (rendered escaped by React)', () => {
    expect(markdownToPlainText('<script>alert(1)</script>')).toBe('<script>alert(1)</script>');
  });
});
