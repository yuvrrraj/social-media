import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Reel from "@/models/Reel";
import User from "@/models/User";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await connectDB();
  const { id } = await params;
  const { uid } = await req.json();
  const user = await User.findOne({ firebaseUid: uid }).lean() as any;
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });
  const reel = await Reel.findById(id);
  if (!reel) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const alreadyReposted = reel.reposts?.map((r: any) => r.toString()).includes(user._id.toString());

  if (alreadyReposted) {
    await Reel.findByIdAndUpdate(id, { $pull: { reposts: user._id }, $inc: { repostsCount: -1 } });
    await User.findByIdAndUpdate(user._id, { $pull: { repostedReels: id } });
    const updated = await Reel.findById(id).lean() as any;
    return NextResponse.json({ reposted: false, repostsCount: updated?.repostsCount ?? 0 });
  } else {
    await Reel.findByIdAndUpdate(id, { $addToSet: { reposts: user._id }, $inc: { repostsCount: 1 } });
    await User.findByIdAndUpdate(user._id, { $addToSet: { repostedReels: id } });
    const updated = await Reel.findById(id).lean() as any;
    return NextResponse.json({ reposted: true, repostsCount: updated?.repostsCount ?? 1 });
  }
}
