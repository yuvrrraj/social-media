import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Post from "@/models/Post";
import User from "@/models/User";

export async function GET(req: NextRequest) {
  await connectDB();
  const q = new URL(req.url).searchParams.get("q") || "";
  if (!q) return NextResponse.json({ posts: [], users: [] });

  const [posts, users] = await Promise.all([
    Post.find({
      $or: [
        { caption: { $regex: q, $options: "i" } },
        { hashtags: { $regex: q, $options: "i" } },
      ],
    })
      .limit(20)
      .populate("userId", "username avatar"),
    User.find({
      $or: [
        { username: { $regex: q, $options: "i" } },
        { name: { $regex: q, $options: "i" } },
      ],
    })
      .limit(10)
      .select("username name avatar"),
  ]);

  return NextResponse.json({ posts, users });
}
