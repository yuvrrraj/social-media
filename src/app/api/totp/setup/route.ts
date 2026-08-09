import { NextRequest, NextResponse } from "next/server";
import { generateSecret, generateURI } from "otplib/functional";
import qrcode from "qrcode";
import { connectDB } from "@/lib/mongodb";
import User from "@/models/User";

export async function POST(req: NextRequest) {
  try {
    const { uid } = await req.json();
    if (!uid) return NextResponse.json({ error: "uid required" }, { status: 400 });

    await connectDB();
    const user = await User.findOne({ firebaseUid: uid });
    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

    const secret = generateSecret();
    const otpauth = generateURI({ strategy: "totp", label: user.email, issuer: "Aura Yc", secret });
    const qrDataUrl = await qrcode.toDataURL(otpauth);

    user.totpSecret = secret;
    user.totpEnabled = false;
    await user.save();

    return NextResponse.json({ qrDataUrl, secret });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Internal error" }, { status: 500 });
  }
}
