import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import User from "@/models/User";

// POST /api/users/[uid]/block  body: { targetUid }  — toggles block
export async function POST(req: NextRequest, { params }: { params: Promise<{ uid: string }> }) {
  await connectDB();
  const { uid } = await params;
  const { targetUid } = await req.json();
  const me = await User.findOne({ firebaseUid: uid });
  const target = await User.findOne({ firebaseUid: targetUid });
  if (!me || !target) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const isBlocked = me.blockedUsers?.map((id: any) => id.toString()).includes(target._id.toString());
  if (isBlocked) {
    await User.findByIdAndUpdate(me._id, { $pull: { blockedUsers: target._id } });
  } else {
    await User.findByIdAndUpdate(me._id, { $addToSet: { blockedUsers: target._id } });
  }
  return NextResponse.json({ blocked: !isBlocked });
}

// GET /api/users/[uid]/block — returns list of blocked users
export async function GET(_req: NextRequest, { params }: { params: Promise<{ uid: string }> }) {
  await connectDB();
  const { uid } = await params;
  const me = await User.findOne({ firebaseUid: uid }).populate("blockedUsers", "username avatar name firebaseUid").lean() as any;
  if (!me) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ blockedUsers: me.blockedUsers || [] });
}
