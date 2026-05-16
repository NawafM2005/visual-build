// Re-export shim. Real source lives in shared/utils so the mobile app
// can import the same helpers. shadcn-generated components import from
// "@/lib/utils" by convention (see components.json) so we keep this
// path stable here.
export { cn, loadingCopy } from "@shared/utils";
