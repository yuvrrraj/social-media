import { NextRequest, NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { connectDB } from "@/lib/mongodb";
import User from "@/models/User";

// GET /api/conversations?uid=firebaseUid
export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const uid = new URL(req.url).searchParams.get("uid");
    if (!uid) return NextResponse.json({ conversations: [] });

    const me = await User.findOne({ firebaseUid: uid }).lean() as any;
    if (!me) return NextResponse.json({ conversations: [] });

    const meId = me._id.toString();

    // get all chats where this user is a participant
    const { data: chats } = await getSupabase()
      .from("chats")
      .select("id, participants")
      .contains("participants", [meId]);

    if (!chats || chats.length === 0) return NextResponse.json({ conversations: [] });

    const conversations = await Promise.all(
      chats.map(async (chat) => {
        const otherId = chat.participants.find((p: string) => p !== meId);
        const [otherUser, lastMsgRes, unreadRes] = await Promise.all([
          User.findById(otherId).select("username avatar name firebaseUid").lean() as any,
          getSupabase().from("messages").select("text, created_at, sender_id").eq("chat_id", chat.id).order("created_at", { ascending: false }).limit(1).single(),
          getSupabase().from("messages").select("*", { count: "exact", head: true }).eq("chat_id", chat.id).eq("seen", false).neq("sender_id", meId),
        ]);
        return {
          conversationId: chat.id,
          otherUser,
          lastMessage: lastMsgRes.data,
          unread: unreadRes.count || 0,
        };
      })
    );

    conversations.sort((a, b) =>
      new Date(b.lastMessage?.created_at || 0).getTime() - new Date(a.lastMessage?.created_at || 0).getTime()
    );

    return NextResponse.json({ conversations });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
