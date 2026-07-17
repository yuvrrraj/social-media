import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Post from "@/models/Post";

export async function POST(_: NextRequest, { params }: { params: { id: string } }) {
  await connectDB();
  const post = await Post.findByIdAndUpdate(
    params.id,
    { $inc: { likes: 1 } },
    { new: true }
  );
  return NextResponse.json({ likes: post.likes });
}
