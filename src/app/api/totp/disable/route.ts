import { NextRequest, NextResponse } from "next/server";
import { verifySync } from "otplib/functional";
import { connectDB } from "@/lib/mongodb";
import User from "@/models/User";

export async function POST(req: NextRequest) {
  try {
    const { uid, token } = await req.json();
    if (!uid || !token) return NextResponse.json({ error: "uid and token required" }, { status: 400 });

    await connectDB();
    const user = await User.findOne({ firebaseUid: uid });
    if (!user?.totpEnabled || !user.totpSecret)
      return NextResponse.json({ error: "TOTP not enabled" }, { status: 400 });

    const { valid } = verifySync({ strategy: "totp", token, secret: user.totpSecret });
    if (!valid) return NextResponse.json({ error: "Invalid code" }, { status: 400 });

    user.totpSecret = null;
    user.totpEnabled = false;
    await user.save();

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Internal error" }, { status: 500 });
  }
}
