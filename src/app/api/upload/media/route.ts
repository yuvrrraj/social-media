import { NextRequest, NextResponse } from "next/server";
import { uploadMedia } from "@/lib/cloudinary";

export async function POST(req: NextRequest) {
  const { file, folder, resourceType, mimeType } = await req.json();
  const dataUri = `data:${mimeType || "image/jpeg"};base64,${file}`;
  const url = await uploadMedia(dataUri, folder || "posts", resourceType || "auto");
  return NextResponse.json({ url });
}
