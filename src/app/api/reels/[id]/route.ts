import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Reel from "@/models/Reel";
import "@/models/User";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await connectDB();
  const { id } = await params;
  const reel = await Reel.findById(id).populate("userId", "username avatar");
  if (!reel) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const obj = reel.toObject();
  obj.user = obj.userId;
  return NextResponse.json({ reel: obj });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await connectDB();
  const { id } = await params;
  const body = await req.json();
  const reel = await Reel.findByIdAndUpdate(id, body, { new: true });
  if (!reel) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ reel });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await connectDB();
  const { id } = await params;
  await Reel.findByIdAndDelete(id);
  return NextResponse.json({ ok: true });
}
