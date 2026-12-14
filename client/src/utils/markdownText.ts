/**
 * Turns Markdown into readable plain text for the compact card preview.
 * (The full, formatted rendering lives in MarkdownPreview.)
 * The output is rendered as a React text node, so it is always escaped.
 */
export function markdownToPlainText(markdown: string): string {
  return (
    markdown
      .replace(/\r\n?/g, '\n')
      // fenced code: keep the code, drop the fences
      .replace(/^```[^\n]*\n?/gm, '')
      // images ![alt](src) -> alt ; links [text](url) -> text
      // (URLs may contain one level of balanced parentheses, e.g. wiki links)
      .replace(/!\[([^\]]*)\]\((?:[^()]|\([^()]*\))*\)/g, '$1')
      .replace(/\[([^\]]+)\]\((?:[^()]|\([^()]*\))*\)/g, '$1')
      // headings, blockquotes, list and task markers
      // ([ \t] rather than \s: \s would also match newlines and eat blank lines)
      .replace(/^[ \t]{0,3}#{1,6}[ \t]+/gm, '')
      .replace(/^[ \t]{0,3}>[ \t]?/gm, '')
      .replace(/^([ \t]*)[-*+][ \t]+\[[ xX]\][ \t]+/gm, '$1')
      .replace(/^([ \t]*)[-*+][ \t]+/gm, '$1• ')
      // horizontal rules
      .replace(/^[ \t]*([-*_])([ \t]*\1){2,}[ \t]*$/gm, '')
      // emphasis, strikethrough and inline code markers
      .replace(/(\*\*|__)(.+?)\1/g, '$2')
      .replace(/(\*|_)(\S(?:.*?\S)?)\1/g, '$2')
      .replace(/~~(.+?)~~/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  );
}
