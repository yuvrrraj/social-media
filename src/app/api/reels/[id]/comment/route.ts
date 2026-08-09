import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Reel from "@/models/Reel";
import User from "@/models/User";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await connectDB();
  const { id } = await params;
  const { uid, text } = await req.json();
  if (!text?.trim()) return NextResponse.json({ error: "Empty comment" }, { status: 400 });
  const user = await User.findOne({ firebaseUid: uid }).lean() as any;
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });
  const comment = { userId: user._id, username: user.username, text: text.trim(), createdAt: new Date() };
  const reel = await Reel.findByIdAndUpdate(
    id,
    { $push: { comments: comment }, $inc: { commentsCount: 1 } },
    { new: true }
  );
  if (!reel) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ comment });
}
