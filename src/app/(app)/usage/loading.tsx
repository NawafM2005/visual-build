export default function UsageLoading() {
  return (
    <div className="mx-auto w-full max-w-2xl animate-pulse space-y-6 px-4 py-8 sm:px-6">
      {/* Header */}
      <div className="h-7 w-24 rounded-lg bg-muted/50" />

      {/* Stats card */}
      <div className="rounded-2xl border border-border p-5 space-y-4">
        <div className="h-4 w-32 rounded bg-muted/50" />
        <div className="h-8 w-20 rounded bg-muted/50" />
        <div className="h-2 rounded-full bg-muted/50" />
        <div className="h-4 w-48 rounded bg-muted/50" />
      </div>

      {/* Table card */}
      <div className="rounded-2xl border border-border overflow-hidden">
        <div className="border-b border-border px-5 py-3.5">
          <div className="h-4 w-32 rounded bg-muted/50" />
        </div>
        <div className="divide-y divide-border">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="flex items-center justify-between px-5 py-3">
              <div className="h-4 w-32 rounded bg-muted/50" />
              <div className="h-4 w-16 rounded bg-muted/50" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
