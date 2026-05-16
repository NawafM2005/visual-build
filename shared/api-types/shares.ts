// Public share-link endpoints.

// POST /api/shares — body is JSON.
export type CreateShareRequest = { generationId: string };

export type CreateShareResponse = {
  shareId: string; // mount under /s/<shareId>
};

export type CreateShareError = { error: string };

// DELETE /api/shares/[id] — body is empty.
export type DeleteShareResponse = { ok: true };
export type DeleteShareError = { error: string };
