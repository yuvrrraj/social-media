import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import User from "@/models/User";

export async function POST(req: NextRequest) {
  await connectDB();
  const { uid, username, email, name, avatar, dob, gender } = await req.json();
  try {
    const user = await User.create({ firebaseUid: uid, username, email, name, avatar, dob, gender });
    return NextResponse.json({ user }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  await connectDB();
  const { uid, ...update } = await req.json();
  try {
    const user = await User.findOneAndUpdate({ firebaseUid: uid }, update, { new: true });
    return NextResponse.json({ user });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
