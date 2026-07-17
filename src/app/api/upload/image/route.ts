import { NextRequest, NextResponse } from "next/server";
import { uploadImage } from "@/lib/imagekit";

export async function POST(req: NextRequest) {
  const { file, fileName, folder } = await req.json();
  const url = await uploadImage(file, fileName, folder || "/posts");
  return NextResponse.json({ url });
}
