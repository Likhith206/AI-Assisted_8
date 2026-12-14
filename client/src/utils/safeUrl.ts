const ALLOWED_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

/**
 * URL allow-list for rendered Markdown links. Blocks javascript:, data:,
 * vbscript: and friends — including obfuscated forms like "java\tscript:"
 * or "JaVaScRiPt:", since browsers ignore whitespace/control characters and
 * case in the scheme. Relative URLs and #anchors are allowed.
 *
 * Returns an empty string for anything unsafe.
 */
export function safeUrl(url: string): string {
  // eslint-disable-next-line no-control-regex
  const compact = url.replace(/[\x00-\x20\x7f-\x9f]/g, '');
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(compact);

  if (!scheme) return url.trim(); // relative path, #anchor, ?query or //host
  return ALLOWED_PROTOCOLS.has(scheme[1]!.toLowerCase() + ':') ? url.trim() : '';
}

/** Stricter rule for images: only absolute http(s) URLs (no data:, no relative). */
export function safeImageUrl(url: string): string {
  const safe = safeUrl(url);
  return /^https?:\/\//i.test(safe) ? safe : '';
}
