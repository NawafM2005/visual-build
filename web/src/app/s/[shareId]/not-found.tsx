export default function ShareNotFound() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="flex shrink-0 items-center border-b border-border px-4 py-3">
        <a href="/" className="text-sm font-semibold tracking-tight">
          VisualBuild
        </a>
      </header>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center">
        <p className="text-5xl font-bold text-muted-foreground/30">404</p>
        <h1 className="text-xl font-semibold">Link not found or revoked</h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          This share link may have been revoked or doesn&apos;t exist.
        </p>
        <a
          href="/"
          className="mt-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-brand-foreground hover:opacity-90"
        >
          Try VisualBuild free
        </a>
      </div>
    </div>
  );
}
