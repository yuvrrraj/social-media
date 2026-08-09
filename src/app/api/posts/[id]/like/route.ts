import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Post from "@/models/Post";
import User from "@/models/User";
import Notification from "@/models/Notification";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await connectDB();
  const { id } = await params;
  const uid = req.nextUrl.searchParams.get("uid");
  const post = await Post.findById(id).lean() as any;
  if (!post) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const likes = post.likedBy?.length ?? 0;
  if (!uid) return NextResponse.json({ likes, liked: false });
  const user = await User.findOne({ firebaseUid: uid }).lean() as any;
  const liked = user ? post.likedBy?.map((x: any) => x.toString()).includes(user._id.toString()) : false;
  return NextResponse.json({ likes, liked });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await connectDB();
  const { id } = await params;
  const { uid } = await req.json();

  const liker = uid ? await User.findOne({ firebaseUid: uid }).lean() as any : null;
  const post = await Post.findById(id).lean() as any;
  if (!post) return NextResponse.json({ error: "Post not found" }, { status: 404 });

  const likerId = liker?._id?.toString();
  const alreadyLiked = post.likedBy?.map((x: any) => x.toString()).includes(likerId);

  const updated = await Post.findByIdAndUpdate(
    id,
    alreadyLiked
      ? { $pull: { likedBy: liker?._id } }
      : { $addToSet: { likedBy: liker?._id } },
    { new: true }
  );

  // create notification if liking (not unliking) and not own post
  if (!alreadyLiked && liker && post.userId?.toString() !== likerId) {
    await Notification.create({
      userId: post.userId,
      fromUserId: liker._id,
      type: "like",
      postId: post._id,
    });
  }

  const newLikes = updated.likedBy?.length ?? 0;
  return NextResponse.json({ likes: newLikes, liked: !alreadyLiked });
}
