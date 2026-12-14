const HEIGHTS = ['h-40', 'h-56', 'h-32', 'h-48', 'h-36', 'h-52', 'h-44', 'h-32'];

/** Placeholder cards shown while the first fetch is in flight. */
export function SkeletonGrid() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" aria-busy="true" aria-label="Loading notes">
      {HEIGHTS.map((height, i) => (
        <div key={i} className={`${height} animate-pulse rounded-2xl border border-stone-200/70 bg-white p-5`}>
          <div className="h-4 w-2/3 rounded-full bg-stone-200/80" />
          <div className="mt-4 space-y-2">
            <div className="h-3 rounded-full bg-stone-100" />
            <div className="h-3 w-5/6 rounded-full bg-stone-100" />
            <div className="h-3 w-4/6 rounded-full bg-stone-100" />
          </div>
        </div>
      ))}
    </div>
  );
}
