import * as FileSystem from "expo-file-system/legacy";

// Convert a base64 data URL into a temp file on disk so FormData can stream
// it as a multipart upload. RN's FormData accepts the { uri, name, type }
// shape for files, but the uri must be a file:// URI — not a data: URL.
//
// Used by:
//   - CleanupModal commit (server returns the cleaned image as a data URL)
//   - AddressLookup (Street View image arrives base64-encoded)
export async function dataUrlToTempFile(
  dataUrl: string,
  prefix = "upload",
): Promise<{ uri: string; name: string; type: string }> {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) throw new Error("Not a base64 data URL");
  const mimeType = match[1];
  const base64 = match[2];
  const ext = mimeType === "image/png" ? "png" : "jpg";
  const path = `${FileSystem.cacheDirectory}${prefix}-${Date.now()}.${ext}`;
  await FileSystem.writeAsStringAsync(path, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });
  return { uri: path, name: `${prefix}.${ext}`, type: mimeType };
}
