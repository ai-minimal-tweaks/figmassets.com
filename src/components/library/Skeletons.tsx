export function GridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-10 md:px-6" aria-busy="true" aria-label="Loading">
      <div className="mb-8 h-9 w-56 animate-pulse rounded-lg bg-white/[.05]" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="overflow-hidden rounded-2xl border border-line">
            <div className="aspect-[16/10] animate-pulse bg-white/[.03]" />
            <div className="space-y-2 p-4">
              <div className="h-4 w-1/2 animate-pulse rounded bg-white/[.05]" />
              <div className="h-3 w-full animate-pulse rounded bg-white/[.04]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PlaygroundSkeleton() {
  return (
    <div className="grid h-[calc(100dvh-56px)] grid-cols-1 lg:grid-cols-[300px_1fr_380px]" aria-busy="true" aria-label="Loading playground">
      <div className="hidden border-r border-line p-4 lg:block">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="mb-5 space-y-2">
            <div className="h-3 w-20 animate-pulse rounded bg-white/[.05]" />
            <div className="h-6 w-full animate-pulse rounded bg-white/[.04]" />
          </div>
        ))}
      </div>
      <div className="bg-dots p-6">
        <div className="h-full animate-pulse rounded-xl border border-line bg-white/[.02]" />
      </div>
      <div className="hidden border-l border-line p-4 lg:block">
        <div className="h-full animate-pulse rounded-xl bg-white/[.03]" />
      </div>
    </div>
  );
}
