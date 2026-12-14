import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="animate-fade-in-up flex flex-col items-center px-6 py-16 text-center sm:py-24">
      <div className="relative mb-6">
        {/* stacked "paper" illustration */}
        <div className="absolute inset-0 translate-x-3 -translate-y-2 rotate-6 rounded-2xl bg-amber-100" />
        <div className="absolute inset-0 -translate-x-2 rotate-[-5deg] rounded-2xl bg-sky-100" />
        <div className="relative flex size-20 items-center justify-center rounded-2xl bg-white text-stone-700 shadow-sm ring-1 ring-stone-200">{icon}</div>
      </div>
      <h2 className="text-lg font-semibold text-stone-900">{title}</h2>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-stone-500">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
