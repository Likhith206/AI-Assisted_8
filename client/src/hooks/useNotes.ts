import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { toast } from 'sonner';
import { CLIENT_ID } from '../services/clientId';
import { notesApi } from '../services/api';
import { createNotesSocket } from '../services/socket';
import type { ConnectionState } from '../types/events';
import type { Note, NoteDraft } from '../types/note';
import { initialNotesState, notesReducer } from '../utils/notesReducer';

export type LoadStatus = 'loading' | 'ready' | 'error';

/**
 * Single source of truth for notes in the UI.
 *
 * Data flow:
 *   1. On mount we GET /notes.
 *   2. Writes go through the REST API; the response is applied locally at
 *      once so the acting tab never waits on the socket.
 *   3. The server then broadcasts note:created / note:updated / note:deleted
 *      to every tab. The reducer is idempotent, so the acting tab receiving
 *      its own echo is harmless; other tabs pick up the change instantly.
 *   4. After a disconnect, Socket.IO reconnects by itself and we re-fetch the
 *      whole list, so changes made while offline aren't missed.
 */
export interface UseNotesOptions {
  /** Called when another tab deletes a note (e.g. to close an open editor). */
  onRemoteDelete?: (id: string) => void;
}

export function useNotes(options: UseNotesOptions = {}) {
  const [state, dispatch] = useReducer(notesReducer, initialNotesState);
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [connection, setConnection] = useState<ConnectionState>('connecting');
  const statusRef = useRef<LoadStatus>('loading');

  // Latest values for use inside long-lived socket handlers.
  const notesRef = useRef(state.notes);
  const optionsRef = useRef(options);
  useEffect(() => {
    notesRef.current = state.notes;
    optionsRef.current = options;
  });

  const applyLoaded = useCallback((notes: Note[]) => {
    dispatch({ type: 'loaded', notes });
    statusRef.current = 'ready';
    setStatus('ready');
    setLoadError(null);
  }, []);

  const applyLoadError = useCallback((err: unknown) => {
    // Keep showing what we have if this was a background re-sync.
    if (statusRef.current !== 'ready') {
      statusRef.current = 'error';
      setStatus('error');
    }
    setLoadError(err instanceof Error ? err.message : 'Failed to load notes');
  }, []);

  const refresh = useCallback(() => notesApi.list().then(applyLoaded, applyLoadError), [applyLoaded, applyLoadError]);

  const retry = useCallback(() => {
    statusRef.current = 'loading';
    setStatus('loading');
    void refresh();
  }, [refresh]);

  // Initial load (ignored if the component unmounts first).
  useEffect(() => {
    let active = true;
    notesApi.list().then(
      (notes) => active && applyLoaded(notes),
      (err: unknown) => active && applyLoadError(err),
    );
    return () => {
      active = false;
    };
  }, [applyLoaded, applyLoadError]);

  // Real-time synchronisation.
  useEffect(() => {
    const socket = createNotesSocket();
    let hasConnected = false;

    socket.on('connect', () => {
      setConnection('connected');
      // First connect: the initial fetch is already in flight unless it failed.
      if (hasConnected || statusRef.current === 'error') {
        void refresh();
        if (hasConnected) toast.success('Back online — notes are in sync');
      }
      hasConnected = true;
    });
    socket.on('disconnect', () => setConnection('disconnected'));
    socket.io.on('reconnect_attempt', () => setConnection('connecting'));

    socket.on('note:created', ({ note, sourceClientId }) => {
      dispatch({ type: 'upsert', note });
      if (sourceClientId !== CLIENT_ID) toast.message(`“${note.title}” was added in another tab`);
    });
    socket.on('note:updated', ({ note }) => {
      dispatch({ type: 'upsert', note });
    });
    socket.on('note:deleted', ({ id, sourceClientId }) => {
      const title = notesRef.current.find((n) => n.id === id)?.title;
      dispatch({ type: 'remove', id });
      if (sourceClientId !== CLIENT_ID) {
        if (title) toast.message(`“${title}” was deleted in another tab`);
        optionsRef.current.onRemoteDelete?.(id);
      }
    });

    return () => {
      socket.removeAllListeners();
      socket.io.removeAllListeners();
      socket.disconnect();
    };
  }, [refresh]);

  const createNote = useCallback(async (draft: NoteDraft): Promise<Note> => {
    const note = await notesApi.create(draft);
    dispatch({ type: 'upsert', note });
    return note;
  }, []);

  const updateNote = useCallback(async (id: string, changes: Partial<NoteDraft>): Promise<Note> => {
    const note = await notesApi.update(id, changes);
    dispatch({ type: 'upsert', note });
    return note;
  }, []);

  const deleteNote = useCallback(async (id: string): Promise<void> => {
    try {
      await notesApi.remove(id);
    } catch (err) {
      // Already gone (e.g. deleted in another tab) — that's the outcome we wanted.
      if (!(err instanceof Error && 'status' in err && err.status === 404)) throw err;
    }
    dispatch({ type: 'remove', id });
  }, []);

  return {
    notes: state.notes,
    status,
    loadError,
    connection,
    retry,
    createNote,
    updateNote,
    deleteNote,
  };
}
