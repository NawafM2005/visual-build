// Re-export shim. Real source lives in shared/db-types.
// Regenerate the source with: pnpm --filter web run db:types
export type {
  Json,
  Database,
  Business,
  BusinessUser,
  Project,
  Generation,
  HiddenCategory,
  HiddenOption,
  CustomOption,
  CustomCategoryRow,
  Share,
} from "@shared/db-types";
