export default function CategoriesLoading() {
  return (
    <div className="mx-auto w-full max-w-2xl animate-pulse space-y-4 px-4 py-6 sm:px-6">
      <div className="h-7 w-28 rounded-lg bg-muted/50" />
      {[...Array(4)].map((_, i) => (
        <div key={i} className="rounded-2xl border border-border overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3.5">
            <div className="h-4 w-36 rounded bg-muted/50" />
            <div className="h-6 w-11 rounded-full bg-muted/50" />
          </div>
          <div className="border-t border-border px-4 py-3 space-y-2">
            {[...Array(3)].map((_, j) => (
              <div key={j} className="flex items-center gap-3">
                <div className="h-10 w-14 rounded-lg bg-muted/50" />
                <div className="h-4 w-28 rounded bg-muted/50" />
                <div className="ml-auto h-6 w-11 rounded-full bg-muted/50" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
