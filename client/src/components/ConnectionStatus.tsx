import clsx from 'clsx';
import type { ConnectionState } from '../types/events';

const LABELS: Record<ConnectionState, string> = {
  connected: 'Live sync on',
  connecting: 'Connecting…',
  disconnected: 'Offline — reconnecting',
};

export function ConnectionStatus({ state, compact }: { state: ConnectionState; compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 text-xs text-stone-500" role="status" title={LABELS[state]}>
      <span className="relative flex size-2">
        {state === 'connected' && <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60 motion-reduce:hidden" />}
        <span
          className={clsx(
            'relative inline-flex size-2 rounded-full',
            state === 'connected' ? 'bg-emerald-500' : state === 'connecting' ? 'bg-amber-400' : 'bg-red-500',
          )}
        />
      </span>
      <span className={clsx(compact && 'sr-only')}>{LABELS[state]}</span>
    </span>
  );
}
