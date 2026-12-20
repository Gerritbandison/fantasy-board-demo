export default function Loading() {
  return (
    <div className="grid gap-5" aria-busy="true" aria-live="polite">
      <p className="font-display text-sm font-bold tracking-widest text-turf uppercase">Loading Chicken League</p>
      <div className="grid gap-2">
        <div className="h-3.5 w-28 animate-pulse rounded bg-line" />
        <div className="h-10 w-2/3 max-w-64 animate-pulse rounded-lg bg-line" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="h-44 animate-pulse rounded-2xl bg-white ring-1 ring-line" />
        <div className="h-44 animate-pulse rounded-2xl bg-white ring-1 ring-line" />
      </div>
    </div>
  );
}
