import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Post from "@/models/Post";

export async function GET(req: NextRequest) {
  await connectDB();
  const { searchParams } = new URL(req.url);
  const page = parseInt(searchParams.get("page") || "1");
  const limit = parseInt(searchParams.get("limit") || "20");

  const posts = await Post.find()
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .populate("userId", "username avatar");

  const normalized = posts.map((p: any) => {
    const obj = p.toObject();
    obj.user = obj.userId;
    return obj;
  });

  return NextResponse.json({ posts: normalized });
}

export async function POST(req: NextRequest) {
  await connectDB();
  const body = await req.json();
  const post = await Post.create(body);
  return NextResponse.json({ post }, { status: 201 });
}
