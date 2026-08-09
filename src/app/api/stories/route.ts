import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Story from "@/models/Story";
import User from "@/models/User";

export async function GET() {
  try {
    await connectDB();
    const stories = await Story.find({ expiresAt: { $gt: new Date() } }).sort({ createdAt: 1 }).lean();
    const userIds = [...new Set(stories.map((s: any) => s.userId?.toString()))];
    const users = await User.find({ _id: { $in: userIds } }).select("username avatar firebaseUid").lean();
    const userMap = Object.fromEntries(users.map((u: any) => [u._id.toString(), u]));
    const grouped: Record<string, any> = {};
    for (const s of stories) {
      const uid = s.userId?.toString();
      if (!uid) continue;
      if (!grouped[uid]) grouped[uid] = { user: userMap[uid], stories: [] };
      grouped[uid].stories.push(s);
    }
    return NextResponse.json({ groups: Object.values(grouped) });
  } catch (err: any) {
    return NextResponse.json({ groups: [], error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const { uid, mediaUrl, mediaType, caption, music, storyDuration } = await req.json();
    const user = await User.findOne({ firebaseUid: uid }).lean() as any;
    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });
    const story = await Story.create({ userId: user._id, mediaUrl, mediaType: mediaType || "image", caption, music: music || undefined, storyDuration: storyDuration || 30 });
    return NextResponse.json({ story }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
