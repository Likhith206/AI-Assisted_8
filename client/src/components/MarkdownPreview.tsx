import clsx from 'clsx';
import ReactMarkdown, { type Components } from 'react-markdown';
import rehypeSanitize from 'rehype-sanitize';
import remarkGfm from 'remark-gfm';
import { remarkHtmlAsText } from '../utils/remarkHtmlAsText';
import { safeImageUrl, safeUrl } from '../utils/safeUrl';

const components: Components = {
  a: ({ href, children }) => {
    if (!href) return <span className="text-stone-500">{children}</span>;
    const external = /^(https?:)?\/\//i.test(href) || href.startsWith('mailto:');
    return (
      <a href={href} {...(external ? { target: '_blank', rel: 'noopener noreferrer nofollow' } : {})}>
        {children}
      </a>
    );
  },
  img: ({ src, alt }) => {
    const safe = typeof src === 'string' ? safeImageUrl(src) : '';
    if (!safe) return <span className="text-stone-500">[image: {alt || 'blocked'}]</span>;
    return <img src={safe} alt={alt ?? ''} loading="lazy" referrerPolicy="no-referrer" />;
  },
};

interface MarkdownPreviewProps {
  content: string;
  className?: string;
}

/**
 * Safe Markdown renderer.
 *  - react-markdown builds React elements (never uses innerHTML).
 *  - remarkHtmlAsText shows raw HTML as literal text instead of rendering it.
 *  - rehype-sanitize (GitHub's allow-list) strips anything unexpected.
 *  - urlTransform allows only http(s), mailto and relative links.
 */
export function MarkdownPreview({ content, className }: MarkdownPreviewProps) {
  if (!content.trim()) {
    return <p className="text-sm text-stone-400 italic">Nothing to preview yet.</p>;
  }

  return (
    <div
      className={clsx(
        'prose prose-stone max-w-none break-words',
        'prose-headings:font-semibold prose-headings:tracking-tight',
        'prose-a:text-violet-700 prose-a:underline-offset-2',
        'prose-code:rounded prose-code:bg-stone-100 prose-code:px-1 prose-code:py-0.5 prose-code:font-normal prose-code:before:content-none prose-code:after:content-none',
        'prose-pre:bg-stone-900 prose-pre:text-stone-100 [&_pre_code]:bg-transparent [&_pre_code]:p-0',
        'prose-img:rounded-lg',
        className,
      )}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkHtmlAsText]}
        rehypePlugins={[rehypeSanitize]}
        urlTransform={safeUrl}
        components={components}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
