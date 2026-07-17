import { NextRequest, NextResponse } from "next/server";
import { uploadVideo } from "@/lib/cloudinary";

export async function POST(req: NextRequest) {
  const { filePath, folder } = await req.json();
  const result = await uploadVideo(filePath, folder || "reels");
  return NextResponse.json(result);
}
