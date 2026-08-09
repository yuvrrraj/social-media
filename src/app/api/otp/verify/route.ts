import { NextRequest } from "next/server";

// Shared store — import from send route
// We use a global to share across hot-reloads in dev
declare global {
  // eslint-disable-next-line no-var
  var __otpStore: Map<string, { otp: string; expires: number }> | undefined;
}
if (!global.__otpStore) global.__otpStore = new Map();
const otpStore = global.__otpStore;

export async function POST(req: NextRequest) {
  const { email, otp } = await req.json();
  if (!email || !otp) return Response.json({ error: "Email and OTP required" }, { status: 400 });

  const record = otpStore.get(email);
  if (!record) return Response.json({ error: "No OTP found. Please request a new one." }, { status: 400 });
  if (Date.now() > record.expires) {
    otpStore.delete(email);
    return Response.json({ error: "OTP expired. Please request a new one." }, { status: 400 });
  }
  if (record.otp !== otp) return Response.json({ error: "Invalid OTP." }, { status: 400 });

  otpStore.delete(email);
  return Response.json({ success: true });
}
