import type { Note, NoteDraft } from '../types/note';
import { CLIENT_ID } from './clientId';

/** Empty string = same origin (Vite proxy in dev, Express static in production). */
export const API_URL: string = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: {
        Accept: 'application/json',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        'X-Client-Id': CLIENT_ID,
        ...init.headers,
      },
    });
  } catch {
    throw new ApiError('Cannot reach the NoteNest server. Is the backend running?', 0);
  }

  if (response.status === 204) return undefined as T;

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = (body as { error?: { message?: string; details?: unknown } } | null)?.error;
    throw new ApiError(error?.message ?? `Request failed (${response.status})`, response.status, error?.details);
  }
  return body as T;
}

/** Thin, typed wrapper around the REST API. */
export const notesApi = {
  list: () => request<Note[]>('/notes'),
  get: (id: string) => request<Note>(`/notes/${encodeURIComponent(id)}`),
  create: (draft: NoteDraft) => request<Note>('/notes', { method: 'POST', body: JSON.stringify(draft) }),
  update: (id: string, changes: Partial<NoteDraft>) =>
    request<Note>(`/notes/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(changes) }),
  remove: (id: string) => request<void>(`/notes/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
