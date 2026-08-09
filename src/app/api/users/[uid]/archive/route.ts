import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Post from "@/models/Post";
import Reel from "@/models/Reel";
import User from "@/models/User";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ uid: string }> }) {
  await connectDB();
  const { uid } = await params;
  const user = await User.findOne({ firebaseUid: uid }).lean() as any;
  if (!user) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const [posts, reels] = await Promise.all([
    Post.find({ userId: user._id, isArchived: true }).sort({ createdAt: -1 }).lean(),
    Reel.find({ userId: user._id, isArchived: true }).sort({ createdAt: -1 }).lean(),
  ]);
  return NextResponse.json({ posts, reels });
}
