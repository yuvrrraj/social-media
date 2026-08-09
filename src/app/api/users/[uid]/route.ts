import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import User from "@/models/User";
import Post from "@/models/Post";
import nodemailer from "nodemailer";

const mailer = nodemailer.createTransport({
  service: "gmail",
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});

export async function GET(req: NextRequest, { params }: { params: Promise<{ uid: string }> }) {
  try {
    await connectDB();
    const { uid } = await params;
    // support lookup by username via ?by=username
    const byUsername = new URL(req.url).searchParams.get("by") === "username";
    let user: any = byUsername
      ? await User.findOne({ username: uid }).lean()
      : await User.findOne({ firebaseUid: uid }).lean();

    if (!user && !byUsername) {
      try {
        user = await User.create({
          firebaseUid: uid,
          username: uid.slice(0, 15),
          email: `${uid}@placeholder.local`,
          name: "",
          avatar: "",
        });
        user = user.toObject();
      } catch {
        user = await User.findOne({ firebaseUid: uid }).lean();
      }
    }

    const posts = (!byUsername && !new URL(req.url).searchParams.get("minimal"))
      ? (user ? await Post.find({ userId: user._id }).sort({ createdAt: -1 }).lean() : [])
      : [];
    return NextResponse.json({ user: user || null, posts });
  } catch (err: any) {
    return NextResponse.json({ user: null, posts: [], error: err.message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ uid: string }> }) {
  try {
    await connectDB();
    const { uid } = await params;
    const body = await req.json();

    // prevent overwriting firebaseUid
    delete body.firebaseUid;

    const user = await User.findOneAndUpdate(
      { firebaseUid: uid },
      { $set: body },
      { new: true, runValidators: true }
    ).lean();

    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });
    return NextResponse.json({ user });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ uid: string }> }) {
  try {
    await connectDB();
    const { uid } = await params;
    const user = await User.findOne({ firebaseUid: uid }).lean() as { _id: any; email?: string; username?: string } | null;
    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });
    await Post.deleteMany({ userId: user._id });
    await User.deleteOne({ firebaseUid: uid });
    // send deletion confirmation email
    if (user.email) {
      await mailer.sendMail({
        from: process.env.SMTP_USER,
        to: user.email,
        subject: "Your account has been permanently deleted",
        html: `<p>Hi ${user.username || "there"},</p><p>Your account has been <strong>permanently deleted</strong> along with all your posts and data. This action cannot be undone.</p><p>If you did not request this, please contact support immediately.</p>`,
      }).catch(() => {});
    }
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
