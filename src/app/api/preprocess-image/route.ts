import { NextResponse } from "next/server";
import sharp from "sharp";
import { cleanupHousePhoto } from "@/lib/gemini";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 120;

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIMES = new Set(["image/jpeg", "image/png"]);

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const isAdmin = !!(
    process.env.ADMIN_EMAIL && user.email === process.env.ADMIN_EMAIL
  );

  const { data: bizUser } = await supabase
    .from("business_users")
    .select("business_id")
    .eq("user_id", user.id)
    .single();

  if (!bizUser && !isAdmin) {
    return NextResponse.json({ error: "Account not configured" }, { status: 403 });
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
  }

  const image = form.get("image");
  if (!(image instanceof File)) {
    return NextResponse.json({ error: "image is required" }, { status: 400 });
  }
  if (!ALLOWED_MIMES.has(image.type)) {
    return NextResponse.json({ error: "Image must be JPEG or PNG" }, { status: 400 });
  }
  if (image.size > MAX_BYTES) {
    return NextResponse.json({ error: "Image must be under 10 MB" }, { status: 400 });
  }

  const inputBuffer = Buffer.from(await image.arrayBuffer());

  try {
    const result = await cleanupHousePhoto(inputBuffer, image.type);
    const outputJpeg =
      result.mimeType === "image/jpeg"
        ? result.imageBuffer
        : await sharp(result.imageBuffer).jpeg({ quality: 92 }).toBuffer();

    return NextResponse.json({
      dataUrl: `data:image/jpeg;base64,${outputJpeg.toString("base64")}`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Cleanup failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
