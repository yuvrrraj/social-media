import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import User from "@/models/User";

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const { senderUid, receiverUid } = await req.json();
    const [sender, receiver] = await Promise.all([
      User.findOne({ firebaseUid: senderUid }).lean() as any,
      User.findOne({ firebaseUid: receiverUid }).lean() as any,
    ]);
    if (!sender || !receiver) return NextResponse.json({ ok: false });

    const convId = [sender._id.toString(), receiver._id.toString()].sort().join("_");
    const key = `typing_${convId}_${sender._id}`;
    (global as any)[key] = Date.now();

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false });
  }
}
