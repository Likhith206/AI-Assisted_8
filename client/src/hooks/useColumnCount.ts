import { useEffect, useState, type RefObject } from 'react';

const BREAKPOINTS: Array<[minWidth: number, columns: number]> = [
  [1180, 4],
  [860, 3],
  [520, 2],
];

function columnsFor(width: number): number {
  return BREAKPOINTS.find(([min]) => width >= min)?.[1] ?? 1;
}

/**
 * Number of masonry columns that fit the *container* (not the window), so the
 * grid adapts correctly whether or not the sidebar is visible.
 */
export function useColumnCount(ref: RefObject<HTMLElement | null>): number {
  const [columns, setColumns] = useState(1);

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setColumns(columnsFor(entry.contentRect.width));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);

  return columns;
}
