import clsx from 'clsx';
import { LoaderCircle } from 'lucide-react';
import type { ButtonHTMLAttributes, ComponentPropsWithRef, ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-stone-900 text-white shadow-sm hover:bg-stone-800 active:bg-stone-950',
  secondary: 'bg-white text-stone-800 ring-1 ring-stone-200 shadow-xs hover:bg-stone-50 hover:ring-stone-300',
  ghost: 'text-stone-600 hover:bg-stone-900/5 hover:text-stone-900',
  danger: 'bg-red-600 text-white shadow-sm hover:bg-red-500 active:bg-red-700',
};

interface ButtonProps extends ComponentPropsWithRef<'button'> {
  variant?: Variant;
  icon?: ReactNode;
  loading?: boolean;
}

export function Button({ variant = 'secondary', icon, loading, className, children, disabled, type = 'button', ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={clsx(
        'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium whitespace-nowrap transition-all duration-150',
        'focus-visible:ring-2 focus-visible:ring-violet-500/60 focus-visible:ring-offset-2 focus-visible:outline-none',
        'disabled:cursor-not-allowed disabled:opacity-60',
        VARIANTS[variant],
        className,
      )}
      {...rest}
    >
      {loading ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : icon}
      {children}
    </button>
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  active?: boolean;
}

/** Square, touch-friendly (40px) icon-only button with an accessible label. */
export function IconButton({ label, active, className, children, type = 'button', ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={clsx(
        'inline-flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors duration-150',
        'focus-visible:ring-2 focus-visible:ring-violet-500/60 focus-visible:outline-none',
        'disabled:cursor-not-allowed disabled:opacity-50',
        active ? 'bg-stone-900 text-white hover:bg-stone-800' : 'text-stone-500 hover:bg-stone-900/5 hover:text-stone-900',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
