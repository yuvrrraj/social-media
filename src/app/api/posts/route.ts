import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Post from "@/models/Post";
import "@/models/User"; // ensure User model is registered for populate

export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");

    const posts = await Post.find({ isArchived: { $ne: true } })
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
  } catch (err: any) {
    return NextResponse.json({ posts: [], error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const body = await req.json();
    const User = (await import("@/models/User")).default;
    // accept either a MongoDB _id or a firebaseUid
    let userId = body.userId;
    if (userId && userId.length !== 24) {
      const user = await User.findOne({ firebaseUid: userId });
      if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });
      userId = user._id;
    }
    const post = await Post.create({ ...body, userId });
    const populated = await post.populate("userId", "username avatar");
    const obj = populated.toObject();
    obj.user = obj.userId;
    return NextResponse.json({ post: obj }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
