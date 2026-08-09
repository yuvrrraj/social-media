import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Story from "@/models/Story";
import User from "@/models/User";
import mongoose from "mongoose";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await connectDB();
    const { id } = await params;
    const { uid } = await req.json();
    const user = await User.findOne({ firebaseUid: uid }).lean() as any;
    if (!user) return NextResponse.json({ ok: true });
    await Story.updateOne(
      { _id: new mongoose.Types.ObjectId(id) },
      { $addToSet: { viewers: user._id } }
    );
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: true });
  }
}
