import SiteNav from "@/components/SiteNav";

export default function TryLayout({ children }: { children: React.ReactNode }) {
  // Hard-height shell on every breakpoint so /try mirrors the dashboard's
  // internal-scroll behavior. Without h-dvh + min-h-0, the photo <section>'s
  // flex-1 collapses to 0px on mobile and HouseViewer's Image-fill renders
  // into a zero-height container — invisible.
  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <SiteNav />
      <div className="flex flex-1 flex-col min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}
