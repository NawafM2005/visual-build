export default function ShareLoading() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3">
        <span className="text-sm font-semibold tracking-tight">VisualBuild</span>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 animate-pulse px-4 py-6 sm:py-10">
        <div className="mb-1 h-7 w-64 rounded-lg bg-muted/50" />
        <div className="mb-6 h-4 w-80 rounded bg-muted/50" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="aspect-video rounded-2xl bg-muted/50" />
          <div className="aspect-video rounded-2xl bg-muted/50" />
        </div>
      </main>
    </div>
  );
}
