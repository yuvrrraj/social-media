import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import User from "@/models/User";
import Post from "@/models/Post";

export async function GET(_: NextRequest, { params }: { params: Promise<{ uid: string }> }) {
  await connectDB();
  const { uid } = await params;
  const user = await User.findOne({ firebaseUid: uid });
  const posts = user ? await Post.find({ userId: user._id }).sort({ createdAt: -1 }) : [];
  return NextResponse.json({ user, posts });
}
