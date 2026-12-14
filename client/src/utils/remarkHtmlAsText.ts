import type { Html, Nodes, Paragraph, Root, Text } from 'mdast';

/**
 * remark plugin: turns every raw HTML node into plain text.
 *
 * Markdown allows inline HTML, which is the classic XSS vector. Instead of
 * rendering it — or silently dropping it — we show it literally, so a note
 * containing `<script>alert(1)</script>` displays exactly that text and
 * nothing executes. React escapes text nodes, so this is safe by construction.
 */
export function remarkHtmlAsText() {
  return (tree: Root) => {
    convert(tree);
  };
}

const FLOW_PARENTS = new Set(['root', 'blockquote', 'listItem', 'footnoteDefinition']);

function convert(node: Nodes): void {
  if (!('children' in node)) return;
  const children = node.children as Nodes[];

  children.forEach((child, index) => {
    if (child.type === 'html') {
      const text: Text = { type: 'text', value: (child as Html).value, position: child.position };
      // Block-level HTML becomes a paragraph; inline HTML becomes text.
      children[index] = FLOW_PARENTS.has(node.type)
        ? ({ type: 'paragraph', children: [text], position: child.position } satisfies Paragraph)
        : text;
    } else {
      convert(child);
    }
  });
}
