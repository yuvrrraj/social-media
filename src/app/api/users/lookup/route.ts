import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import User from "@/models/User";

export async function GET(req: NextRequest) {
  const username = new URL(req.url).searchParams.get("username");
  if (!username) return NextResponse.json({ error: "Username required" }, { status: 400 });

  await connectDB();
  const user = await User.findOne({ username: { $regex: `^${username}$`, $options: "i" } }).select("email").lean() as { email?: string } | null;
  if (!user?.email) return NextResponse.json({ error: "User not found" }, { status: 404 });

  return NextResponse.json({ email: user.email });
}
