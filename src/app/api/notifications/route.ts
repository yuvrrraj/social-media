import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Notification from "@/models/Notification";
import User from "@/models/User";

export async function GET(req: NextRequest) {
  await connectDB();
  const { searchParams } = new URL(req.url);
  const uid = searchParams.get("uid");
  const countOnly = searchParams.get("count") === "1";

  const me = await User.findOne({ firebaseUid: uid }).lean() as any;
  if (!me) return NextResponse.json({ notifications: [], unread: 0 });

  if (countOnly) {
    const unread = await Notification.countDocuments({ userId: me._id, read: false });
    return NextResponse.json({ unread });
  }

  const notifs = await Notification.find({ userId: me._id })
    .sort({ createdAt: -1 }).limit(30).lean();

  const fromIds = [...new Set(notifs.map((n: any) => n.fromUserId?.toString()))];
  const users = await User.find({ _id: { $in: fromIds } }).select("username avatar").lean();
  const userMap = Object.fromEntries(users.map((u: any) => [u._id.toString(), u]));

  const result = notifs.map((n: any) => ({
    ...n,
    fromUser: userMap[n.fromUserId?.toString()] || null,
  }));

  await Notification.updateMany({ userId: me._id, read: false }, { read: true });

  return NextResponse.json({ notifications: result });
}
