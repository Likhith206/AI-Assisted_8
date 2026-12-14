import { describe, expect, it } from 'vitest';
import { safeImageUrl, safeUrl } from './safeUrl';

describe('safeUrl', () => {
  it.each(['https://example.com', 'http://example.com/a?b=c', 'mailto:hi@example.com', '/relative', '#anchor', '?q=1', 'page.html', '//cdn.example.com/x'])(
    'allows %s',
    (url) => expect(safeUrl(url)).toBe(url),
  );

  it.each([
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    ' javascript:alert(1)',
    'java\tscript:alert(1)',
    'java\nscript:alert(1)',
    'jav\u0000ascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    'file:///etc/passwd',
  ])('blocks %j', (url) => expect(safeUrl(url)).toBe(''));
});

describe('safeImageUrl', () => {
  it('only allows absolute http(s) images', () => {
    expect(safeImageUrl('https://example.com/a.png')).toBe('https://example.com/a.png');
    expect(safeImageUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBe('');
    expect(safeImageUrl('x')).toBe('');
    expect(safeImageUrl('javascript:alert(1)')).toBe('');
  });
});
