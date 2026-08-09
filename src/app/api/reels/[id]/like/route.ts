import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Reel from "@/models/Reel";
import User from "@/models/User";
import mongoose from "mongoose";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await connectDB();
    const { id } = await params;
    const { uid } = await req.json();
    const user = await User.findOne({ firebaseUid: uid }).lean() as any;
    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });
    const userId = new mongoose.Types.ObjectId(user._id);
    const reel = await Reel.findById(id);
    if (!reel) return NextResponse.json({ error: "Reel not found" }, { status: 404 });
    const liked = reel.likedBy.some((id: any) => id.toString() === userId.toString());
    if (liked) {
      reel.likedBy.pull(userId);
      reel.likes = Math.max(0, reel.likes - 1);
    } else {
      reel.likedBy.push(userId);
      reel.likes += 1;
    }
    await reel.save();
    return NextResponse.json({ liked: !liked, likes: reel.likes });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
