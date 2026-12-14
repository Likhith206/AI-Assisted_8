import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MarkdownPreview } from './MarkdownPreview';

function renderMd(content: string) {
  return render(<MarkdownPreview content={content} />).container;
}

describe('MarkdownPreview — rendering', () => {
  it('renders headings, emphasis, lists, links and code blocks', () => {
    const el = renderMd(
      [
        '# Title',
        '## Subtitle',
        'Some **bold** and _italic_ text with `inline code`.',
        '',
        '- one',
        '- two',
        '',
        '1. first',
        '2. second',
        '',
        '[Example](https://example.com)',
        '',
        '```js',
        'const x = 1;',
        '```',
      ].join('\n'),
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Title' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Subtitle' })).toBeInTheDocument();
    expect(el.querySelector('strong')?.textContent).toBe('bold');
    expect(el.querySelector('em')?.textContent).toBe('italic');
    expect(el.querySelectorAll('ul > li')).toHaveLength(2);
    expect(el.querySelectorAll('ol > li')).toHaveLength(2);
    expect(el.querySelector('pre code')?.textContent).toContain('const x = 1;');

    const link = screen.getByRole('link', { name: 'Example' });
    expect(link).toHaveAttribute('href', 'https://example.com');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
  });

  it('supports GitHub-flavoured task lists and tables', () => {
    const el = renderMd('- [x] done\n- [ ] todo\n\n| a | b |\n|---|---|\n| 1 | 2 |');
    expect(el.querySelectorAll('input[type="checkbox"]')).toHaveLength(2);
    expect(el.querySelector('table')).not.toBeNull();
  });

  it('shows a placeholder for empty content', () => {
    renderMd('   ');
    expect(screen.getByText('Nothing to preview yet.')).toBeInTheDocument();
  });
});

describe('MarkdownPreview — XSS protection', () => {
  it('never creates script elements; shows raw HTML as text', () => {
    const el = renderMd('<script>alert("xss")</script>');
    expect(el.querySelector('script')).toBeNull();
    expect(el.textContent).toContain('<script>alert("xss")</script>');
  });

  it('does not render HTML elements or event-handler attributes', () => {
    const el = renderMd('Hello <img src=x onerror="alert(1)"> <b onclick="alert(2)">bold?</b>\n\n<iframe src="https://evil.example"></iframe>');
    expect(el.querySelector('img')).toBeNull();
    expect(el.querySelector('iframe')).toBeNull();
    expect(el.querySelector('b')).toBeNull();
    expect(el.querySelector('[onerror], [onclick]')).toBeNull();
    expect(el.textContent).toContain('<img src=x onerror="alert(1)">');
  });

  it.each(['javascript:alert(1)', 'JAVASCRIPT:alert(1)', 'data:text/html;base64,PHNjcmlwdD4=', 'vbscript:msgbox(1)'])(
    'neutralises dangerous link %s',
    (url) => {
      const el = renderMd(`[click me](${url})`);
      expect(el.querySelector('a')).toBeNull();
      expect(el.innerHTML).not.toMatch(/javascript:|vbscript:|data:text/i);
      expect(screen.getByText('click me')).toBeInTheDocument();
    },
  );

  it('neutralises dangerous autolinks and reference links', () => {
    const el = renderMd('[ref][1]\n\n[1]: javascript:alert(1)');
    expect(el.innerHTML).not.toMatch(/javascript:/i);
  });

  it('blocks unsafe image sources but allows https images', () => {
    const bad = renderMd('![pic](javascript:alert(1)) ![data](data:image/svg+xml;base64,PHN2Zz4=)');
    expect(bad.querySelector('img')).toBeNull();

    const good = renderMd('![ok](https://example.com/a.png)');
    const img = good.querySelector('img');
    expect(img).toHaveAttribute('src', 'https://example.com/a.png');
    expect(img).toHaveAttribute('referrerpolicy', 'no-referrer');
  });
});
