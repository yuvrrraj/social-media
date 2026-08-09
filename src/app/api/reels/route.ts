import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import Reel from "@/models/Reel";
import User from "@/models/User";

export async function GET(req: NextRequest) {
  await connectDB();
  const { searchParams } = new URL(req.url);
  const uid = searchParams.get("uid");
  const reposts = searchParams.get("reposts"); // fetch reposted reels for a user
  let query: any = { isArchived: { $ne: true } };
  let me: any = null;
  if (uid) {
    me = await User.findOne({ firebaseUid: uid }).lean() as any;
    if (me) {
      if (reposts) {
        // return reels this user has reposted — cast to ObjectId so Mongoose matches correctly
        const repostedIds = (me.repostedReels || []).map((id: any) => {
          try { return new mongoose.Types.ObjectId(id.toString()); } catch { return null; }
        }).filter(Boolean);
        query = { _id: { $in: repostedIds }, isArchived: { $ne: true } };
      } else {
        query.userId = me._id;
      }
    }
  }
  const reels = await Reel.find(query).sort({ createdAt: -1 }).limit(50).lean();
  const userIds = [...new Set(reels.map((r: any) => r.userId?.toString()))];
  const users = await User.find({ _id: { $in: userIds } }).select("username avatar").lean();
  const userMap = Object.fromEntries(users.map((u: any) => [u._id.toString(), u]));
  const myRepostedIds = me ? (me.repostedReels || []).map((id: any) => id.toString()) : [];
  const result = reels.map((r: any) => ({
    ...r,
    user: userMap[r.userId?.toString()] || null,
    isReposted: myRepostedIds.includes(r._id.toString()),
  }));
  return NextResponse.json({ reels: result });
}

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const { uid, videoUrl, thumbnailUrl, caption, hashtags, duration, muteOriginalAudio } = await req.json();
    const user = await User.findOne({ firebaseUid: uid }).lean() as any;
    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });
    const reel = await Reel.create({ userId: user._id, videoUrl, thumbnailUrl, caption, hashtags: hashtags || [], duration, muteOriginalAudio: !!muteOriginalAudio });
    return NextResponse.json({ reel }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
