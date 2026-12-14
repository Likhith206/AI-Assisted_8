/**
 * A random id for *this browser tab*. It is sent with every write request
 * (X-Client-Id header) and echoed back in real-time events, so a tab can tell
 * its own changes apart from changes made elsewhere.
 *
 * Deliberately not persisted: every tab, including duplicated ones, gets its own.
 */
export const CLIENT_ID: string =
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `tab-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
