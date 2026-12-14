import clsx from 'clsx';
import { useEffect, useRef, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';

const FOCUSABLE = 'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

let openModals = 0;

interface ModalProps {
  onClose: () => void;
  labelledBy: string;
  children: ReactNode;
  size?: 'sm' | 'lg';
  /** Element to focus when the modal opens (defaults to the first focusable element). */
  initialFocus?: RefObject<HTMLElement | null>;
  /** Stack above another open modal (e.g. a confirm dialog over the editor). */
  elevated?: boolean;
}

/**
 * Accessible modal dialog: renders in a portal, traps Tab focus, closes on
 * Escape or backdrop click, locks page scrolling and restores focus to the
 * previously focused element when it closes. On small screens the large
 * variant becomes a full-screen sheet.
 */
export function Modal({ onClose, labelledBy, children, size = 'lg', initialFocus, elevated }: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const target = initialFocus?.current ?? panel?.querySelector<HTMLElement>(FOCUSABLE) ?? panel;
    target?.focus();
    return () => previouslyFocused?.focus?.();
  }, [initialFocus]);

  useEffect(() => {
    openModals += 1;
    document.body.style.overflow = 'hidden';
    return () => {
      openModals -= 1;
      if (openModals === 0) document.body.style.overflow = '';
    };
  }, []);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== 'Tab' || !panelRef.current) return;

    const focusable = [...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement);
    if (focusable.length === 0) return;
    const first = focusable[0]!;
    const last = focusable[focusable.length - 1]!;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return createPortal(
    <div
      className={clsx('fixed inset-0 flex justify-center', elevated ? 'z-60' : 'z-50', size === 'lg' ? 'items-stretch sm:items-center sm:p-6' : 'items-center p-4')}
      onKeyDown={handleKeyDown}
    >
      <div className="animate-fade-in absolute inset-0 bg-stone-900/35 backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        className={clsx(
          'animate-scale-in relative flex w-full flex-col bg-white shadow-2xl ring-1 ring-stone-900/5 outline-none',
          size === 'lg'
            ? 'h-dvh max-w-3xl sm:h-auto sm:max-h-[min(90dvh,860px)] sm:rounded-2xl'
            : 'max-w-md rounded-2xl',
        )}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
