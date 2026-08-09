import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Post from "@/models/Post";
import User from "@/models/User";
import Notification from "@/models/Notification";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await connectDB();
  const { id } = await params;
  const { text, uid } = await req.json();
  if (!text?.trim()) return NextResponse.json({ error: "Empty comment" }, { status: 400 });

  const commenter = uid ? await User.findOne({ firebaseUid: uid }).lean() as any : null;
  const post = await Post.findById(id).lean() as any;
  if (!post) return NextResponse.json({ error: "Post not found" }, { status: 404 });

  const comment = { username: commenter?.username || "user", avatar: commenter?.avatar || null, text, createdAt: new Date() };
  const updated = await Post.findByIdAndUpdate(id, { $push: { comments: comment }, $inc: { commentsCount: 1 } }, { new: true });

  // create notification if not own post
  if (commenter && post.userId?.toString() !== commenter._id?.toString()) {
    await Notification.create({
      userId: post.userId,
      fromUserId: commenter._id,
      type: "comment",
      postId: post._id,
    });
  }

  const saved = updated.comments[updated.comments.length - 1];
  return NextResponse.json({ comment: { ...saved.toObject?.() ?? saved, avatar: commenter?.avatar || null } });
}
