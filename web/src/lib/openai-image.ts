// OpenAI gpt-image-1 wrapper used as the backup image-edit model when Gemini
// Pro is overloaded or times out. Mirrors the shape of generateContentWithFallback's
// output so the existing pipelines can swap models without further changes.
//
// Endpoint: POST https://api.openai.com/v1/images/edits
// Docs:     https://platform.openai.com/docs/api-reference/images/createEdit
//
// Multi-image conditioning: gpt-image-1's /v1/images/edits accepts up to 16
// files via the `image[]` form field, so we can pass the user's house photo
// plus an optional reference material image side-by-side.

const OPENAI_IMAGE_MODEL =
  process.env.OPENAI_IMAGE_MODEL?.trim() || "gpt-image-1";

const OPENAI_API_BASE =
  process.env.OPENAI_API_BASE?.trim() || "https://api.openai.com";

const DEFAULT_TIMEOUT_MS = 90_000;

export type OpenAIImageInput = {
  prompt: string;
  userImage: { buffer: Buffer; mimeType: string };
  // Optional reference material image (e.g. asphalt-shingle texture).
  referenceImage?: { buffer: Buffer; mimeType: string };
  // Output size — defaults to "auto" so OpenAI picks the closest supported
  // aspect ratio to the input. The downstream pipeline already resizes to
  // match the original canvas, so this can drift from the input.
  size?: "1024x1024" | "1024x1536" | "1536x1024" | "auto";
  signal?: AbortSignal;
};

export type OpenAIImageOutput = {
  buffer: Buffer;
  mimeType: string;
};

function getKey(): string {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) {
    throw new Error("OPENAI_API_KEY is not set");
  }
  return key;
}

function fileExtFromMime(mime: string): string {
  if (mime === "image/jpeg") return "jpg";
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  return "bin";
}

export async function generateImageEdit(
  input: OpenAIImageInput,
): Promise<OpenAIImageOutput> {
  const apiKey = getKey();

  // Multipart/form-data via the standard FormData/File constructors. Each
  // image becomes a separate `image[]` field per the OpenAI API.
  const form = new FormData();
  form.set("model", OPENAI_IMAGE_MODEL);
  form.set("prompt", input.prompt);
  form.set("size", input.size ?? "auto");

  const userFile = new File(
    [new Uint8Array(input.userImage.buffer)],
    `user.${fileExtFromMime(input.userImage.mimeType)}`,
    { type: input.userImage.mimeType },
  );
  form.append("image[]", userFile);

  if (input.referenceImage) {
    const refFile = new File(
      [new Uint8Array(input.referenceImage.buffer)],
      `ref.${fileExtFromMime(input.referenceImage.mimeType)}`,
      { type: input.referenceImage.mimeType },
    );
    form.append("image[]", refFile);
  }

  const callTimeout = AbortSignal.timeout(DEFAULT_TIMEOUT_MS);
  const signal = input.signal
    ? AbortSignal.any([input.signal, callTimeout])
    : callTimeout;

  const res = await fetch(`${OPENAI_API_BASE}/v1/images/edits`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
    signal,
  });

  if (!res.ok) {
    let detail = "";
    try {
      detail = await res.text();
    } catch {}
    throw new Error(
      `OpenAI image edit failed (HTTP ${res.status})${detail ? `: ${detail.slice(0, 300)}` : ""}`,
    );
  }

  const json = (await res.json()) as {
    data?: Array<{ b64_json?: string; url?: string }>;
  };
  const entry = json.data?.[0];
  if (!entry?.b64_json) {
    throw new Error("OpenAI image edit returned no inline image data");
  }

  return {
    buffer: Buffer.from(entry.b64_json, "base64"),
    mimeType: "image/png",
  };
}
