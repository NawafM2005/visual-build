import SiteNav from "@/components/SiteNav";

export default function TryLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh lg:overflow-hidden">
      <SiteNav />
      <div className="flex flex-1 flex-col lg:min-h-0">{children}</div>
    </div>
  );
}
