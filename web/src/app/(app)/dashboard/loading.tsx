export default function DashboardLoading() {
  return (
    <div className="flex h-full animate-pulse flex-col gap-0 md:flex-row">
      {/* Left panel skeleton */}
      <div className="flex flex-1 flex-col gap-4 p-4 md:p-6">
        {/* Image area */}
        <div className="flex-1 rounded-2xl bg-muted/50 min-h-48" />
        {/* Action bar */}
        <div className="flex gap-2">
          <div className="h-9 w-28 rounded-lg bg-muted/50" />
          <div className="h-9 w-24 rounded-lg bg-muted/50" />
        </div>
        {/* History strip */}
        <div className="flex gap-2 overflow-hidden">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-16 w-16 shrink-0 rounded-lg bg-muted/50" />
          ))}
        </div>
      </div>

      {/* Right panel skeleton */}
      <div className="w-full shrink-0 border-t border-border p-4 md:w-72 md:border-l md:border-t-0 md:p-5 lg:w-80">
        {/* Category tabs */}
        <div className="mb-4 flex gap-2 overflow-hidden">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-8 w-20 shrink-0 rounded-full bg-muted/50" />
          ))}
        </div>
        {/* Options grid */}
        <div className="grid grid-cols-2 gap-3">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="aspect-video rounded-xl bg-muted/50" />
          ))}
        </div>
        {/* Generate button */}
        <div className="mt-4 h-11 rounded-xl bg-muted/50" />
      </div>
    </div>
  );
}
