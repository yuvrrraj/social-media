import { NextRequest } from "next/server";
import nodemailer from "nodemailer";

declare global {
  // eslint-disable-next-line no-var
  var __otpStore: Map<string, { otp: string; expires: number }> | undefined;
}
if (!global.__otpStore) global.__otpStore = new Map();
const otpStore = global.__otpStore;

export async function POST(req: NextRequest) {
  const { email } = await req.json();
  if (!email) return Response.json({ error: "Email required" }, { status: 400 });

  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  otpStore.set(email, { otp, expires: Date.now() + 10 * 60 * 1000 });

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });

  try {
    await transporter.sendMail({
      from: `"Aura Yc" <${process.env.SMTP_USER}>`,
      to: email,
      subject: "Your verification code",
      text: `Your verification code is: ${otp}\n\nThis code expires in 10 minutes.`,
    });
    return Response.json({ success: true });
  } catch (err: any) {
    return Response.json({ error: "Failed to send email: " + err.message }, { status: 500 });
  }
}
