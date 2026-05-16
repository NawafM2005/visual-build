// Re-export shim. Real source lives in shared/categories.
// Note: the `referencePath` field on Option was removed when this moved to
// shared/ — callers that need the disk path should use builtinReferenceDiskPath,
// and callers that need a fetchable URL should use builtinReferenceUrl.
export {
  PROMPT_LIBRARY_VERSION,
  CATEGORIES,
  getOption,
  builtinReferenceDiskPath,
  builtinReferenceUrl,
} from "@shared/categories";
export type { CategoryId, Option, Category } from "@shared/categories";
