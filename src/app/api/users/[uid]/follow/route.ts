import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import User from "@/models/User";

// POST /api/users/[uid]/follow  body: { currentUid: string }
export async function POST(req: NextRequest, { params }: { params: Promise<{ uid: string }> }) {
  try {
    await connectDB();
    const { uid } = await params;
    const { currentUid } = await req.json();
    if (!currentUid || currentUid === uid) return NextResponse.json({ error: "Invalid" }, { status: 400 });

    const [target, current] = await Promise.all([
      User.findOne({ firebaseUid: uid }),
      User.findOne({ firebaseUid: currentUid }),
    ]);
    if (!target || !current) return NextResponse.json({ error: "User not found" }, { status: 404 });

    const isFollowing = current.following.some((id: any) => id.equals(target._id));

    if (isFollowing) {
      // unfollow
      await Promise.all([
        User.findByIdAndUpdate(current._id, { $pull: { following: target._id } }),
        User.findByIdAndUpdate(target._id, { $pull: { followers: current._id } }),
      ]);
      return NextResponse.json({ following: false, followers: target.followers.length - 1 });
    } else {
      // follow
      await Promise.all([
        User.findByIdAndUpdate(current._id, { $addToSet: { following: target._id } }),
        User.findByIdAndUpdate(target._id, { $addToSet: { followers: current._id } }),
      ]);
      return NextResponse.json({ following: true, followers: target.followers.length + 1 });
    }
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
