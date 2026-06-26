export default function BillingLoading() {
  return (
    <div className="mx-auto w-full max-w-2xl animate-pulse space-y-4 px-4 py-8 sm:px-6">
      {/* Status card */}
      <div className="rounded-2xl border border-border p-5 space-y-3">
        <div className="h-4 w-28 rounded bg-muted/50" />
        <div className="h-8 w-56 rounded bg-muted/50" />
        <div className="h-4 w-72 rounded bg-muted/50" />
        <div className="h-11 w-48 rounded-xl bg-muted/50" />
      </div>

      {/* Plan card */}
      <div className="rounded-2xl border border-border p-5 space-y-3">
        <div className="flex justify-between">
          <div className="h-5 w-24 rounded bg-muted/50" />
          <div className="h-7 w-16 rounded bg-muted/50" />
        </div>
        {[...Array(5)].map((_, i) => (
          <div key={i} className="h-4 w-full rounded bg-muted/50" />
        ))}
      </div>
    </div>
  );
}
