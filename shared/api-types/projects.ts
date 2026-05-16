// Per-project endpoints.

// GET /api/projects
// Lists the business's projects, newest-first, with signed original-image
// URLs for thumbnails. Limit 50.
export type ProjectListItem = {
  id: string;
  name: string;
  originalUrl: string; // signed URL, 1h TTL
  generationCount: number;
  creatorLabel: string | null;
  created_at: string;
};
export type GetProjectsResponse = ProjectListItem[];
export type GetProjectsError = { error: string };

// GET /api/projects/[id]/generations
// Returns the project's generations newest-first with each output's signed URL
// and any active public share.
export type GenerationRecord = {
  id: string;
  category_id: string | null;
  custom_category_id: string | null;
  option_id: string | null;
  custom_option_id: string | null;
  custom_prompt_text: string | null;
  outputUrl: string;
  created_at: string;
  shareId: string | null;
  shareViewCount: number | null;
};
export type GetProjectGenerationsResponse = GenerationRecord[];

// PATCH /api/projects/[id] — rename
export type UpdateProjectRequest = { name: string };
export type UpdateProjectResponse = { id: string; name: string };
export type UpdateProjectError = { error: string };

// DELETE /api/projects/[id]
// Cascades to all generations under the project.
export type DeleteProjectResponse = { ok: true };
export type DeleteProjectError = { error: string };
