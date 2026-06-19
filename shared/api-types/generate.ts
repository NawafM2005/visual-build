// POST /api/generate
//
// Request: multipart/form-data with these fields. Both web and mobile send
// FormData rather than JSON because the photo + optional reference image
// are uploaded inline.
//
// Exactly one of optionId / customOptionId / customPromptText must be set.
// Category mode is determined by which category-id field is present:
//   - categoryId (built-in)
//   - customCategoryId (per-business custom category)
//   - neither (only valid in freeform mode with customPromptText)
export type GenerateRequestFields = {
  image?: File | Blob; // required iff projectId is not set (new project upload)
  projectId?: string; // existing project — server will reuse its original photo
  categoryId?: string; // built-in CategoryId, e.g. "roof"
  customCategoryId?: string; // UUID of a per-business custom category
  optionId?: string; // built-in option id within categoryId
  customOptionId?: string; // UUID of a per-business custom option
  customPromptText?: string; // 8–600 chars freeform
  customRefImage?: File | Blob; // optional reference image (freeform mode only)
};

export type GenerateResponse = {
  projectId: string;
  projectName: string;
  generationId: string;
  isNewProject: boolean;
  originalUrl: string; // signed URL, 1h TTL
  outputUrl: string; // signed URL, 1h TTL
  usedBackupModel: boolean; // true when Flash fallback was used (Pro busy)
};

// Server returns one of these on failure. Status codes:
//   400 validation, 401 unauthorized, 402 fair-use limit, 403 no business,
//   404 project/option not found, 499 client disconnected,
//   502 gemini error, 503 MODEL_UNAVAILABLE, 504 MODEL_TIMEOUT.
export type GenerateError = {
  error: string;
  code?: "MODEL_TIMEOUT" | "MODEL_UNAVAILABLE";
};
