export default function AdminLoading() {
  return (
    <div className="min-h-dvh bg-background">
      <div className="mx-auto max-w-5xl animate-pulse space-y-8 px-4 py-8 sm:px-6">
        {/* Forms row */}
        <div className="grid gap-6 lg:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="rounded-2xl border border-border bg-card p-5 space-y-4">
              <div className="h-4 w-32 rounded bg-muted/50" />
              {[...Array(3)].map((_, j) => (
                <div key={j} className="space-y-1.5">
                  <div className="h-3 w-24 rounded bg-muted/50" />
                  <div className="h-9 rounded-lg bg-muted/50" />
                </div>
              ))}
              <div className="h-10 rounded-xl bg-muted/50" />
            </div>
          ))}
        </div>
        {/* Table */}
        <div className="rounded-2xl border border-border bg-card overflow-hidden">
          <div className="border-b border-border px-5 py-3.5">
            <div className="h-4 w-24 rounded bg-muted/50" />
          </div>
          <div className="divide-y divide-border">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-3">
                <div className="h-4 w-32 rounded bg-muted/50" />
                <div className="h-4 w-40 rounded bg-muted/50" />
                <div className="ml-auto h-4 w-16 rounded bg-muted/50" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
