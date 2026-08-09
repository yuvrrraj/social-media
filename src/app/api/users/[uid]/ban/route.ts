import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import User from "@/models/User";
import nodemailer from "nodemailer";

const mailer = nodemailer.createTransport({
  service: "gmail",
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ uid: string }> }) {
  try {
    await connectDB();
    const { uid } = await params;
    const { days } = await req.json();
    const bannedUntil = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    const user = await User.findOneAndUpdate(
      { firebaseUid: uid },
      { $set: { bannedUntil } },
      { new: true }
    ).lean() as { email?: string; username?: string } | null;
    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });
    if (user.email) {
      await mailer.sendMail({
        from: process.env.SMTP_USER,
        to: user.email,
        subject: "Your account has been temporarily deactivated",
        html: `<p>Hi ${user.username || "there"},</p><p>Your account has been <strong>temporarily deactivated</strong> for <strong>${days} day${days > 1 ? "s" : ""}</strong>. It will be automatically restored on <strong>${bannedUntil.toDateString()}</strong>.</p><p>If you did not request this, please contact support.</p>`,
      }).catch(() => {});
    }
    return NextResponse.json({ success: true, bannedUntil });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
