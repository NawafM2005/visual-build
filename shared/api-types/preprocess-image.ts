// AI photo cleanup flow. Two-step: preview returns a base64 data URL the user
// confirms, then commit uploads the bytes the user accepted.

// POST /api/preprocess-image/preview
// Multipart form-data: exactly one of `projectId` or `image` must be present.
export type PreprocessPreviewRequestFields = {
  projectId?: string; // existing project — cleanup its original
  image?: File | Blob; // new upload — JPEG or PNG, ≤10 MB
};

export type PreprocessPreviewResponse = {
  cleanedDataUrl: string; // "data:image/jpeg;base64,…" — the cleaned preview
  beforeUrl: string | null; // signed URL of the before, only set when projectId was provided
  usedBackupModel: boolean;
};

export type PreprocessPreviewError = {
  error: string;
  code?: "MODEL_TIMEOUT" | "MODEL_UNAVAILABLE";
};

// POST /api/preprocess-image/commit
// Multipart form-data. cleanedImage is required; projectId is optional
// (omit to create a brand-new project).
export type PreprocessCommitRequestFields = {
  cleanedImage: File | Blob; // JPEG or PNG, ≤15 MB
  projectId?: string;
};

export type PreprocessCommitResponse = {
  projectId: string;
  projectName: string;
  isNewProject: boolean;
  originalUrl: string; // signed URL of the now-cleaned original
};

export type PreprocessCommitError = { error: string };
