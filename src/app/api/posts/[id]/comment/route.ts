import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Post from "@/models/Post";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await connectDB();
  const { id } = await params;
  const { text, username } = await req.json();
  if (!text?.trim()) return NextResponse.json({ error: "Empty comment" }, { status: 400 });

  const comment = { username: username || "user", text, createdAt: new Date() };
  const post = await Post.findByIdAndUpdate(id, { $push: { comments: comment } }, { new: true });
  return NextResponse.json({ comment: post.comments[post.comments.length - 1] });
}
