import { LIMITS } from '../types/note';

/** Same normalisation the server applies: trim, drop leading '#', lowercase. */
export function normaliseTag(raw: string): string {
  return raw.trim().replace(/^#+/, '').trim().toLowerCase().replace(/,/g, '').slice(0, LIMITS.tagMax);
}
