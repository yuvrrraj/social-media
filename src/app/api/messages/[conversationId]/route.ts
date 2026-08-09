import { NextRequest, NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { connectDB } from "@/lib/mongodb";
import User from "@/models/User";

function makeChatId(a: string, b: string) {
  return [a, b].sort().join("_");
}

async function getOrCreateChat(meId: string, otherId: string) {
  const chatId = makeChatId(meId, otherId);
  const { data: existing } = await getSupabase().from("chats").select("id").eq("id", chatId).single();
  if (existing) return chatId;
  await getSupabase().from("chats").insert({ id: chatId, participants: [meId, otherId] });
  return chatId;
}

// GET /api/messages/[conversationId]?uid=firebaseUid&with=otherFirebaseUid
export async function GET(req: NextRequest, { params }: { params: Promise<{ conversationId: string }> }) {
  try {
    await connectDB();
    const { conversationId } = await params;
    const url = new URL(req.url);
    const uid = url.searchParams.get("uid");
    const withUid = url.searchParams.get("with");

    const [me, other] = await Promise.all([
      User.findOne({ firebaseUid: uid }).lean() as any,
      User.findOne({ firebaseUid: withUid }).lean() as any,
    ]);
    if (!me || !other) return NextResponse.json({ messages: [], chatId: null });

    const meId = me._id.toString();
    const otherId = other._id.toString();
    const chatId = conversationId === "new" ? await getOrCreateChat(meId, otherId) : conversationId;

    const { data: messages } = await getSupabase()
      .from("messages")
      .select("id, text, seen, created_at, sender_id")
      .eq("chat_id", chatId)
      .order("created_at", { ascending: true });

    // mark as seen
    await getSupabase().from("messages").update({ seen: true })
      .eq("chat_id", chatId).eq("seen", false).neq("sender_id", meId);

    // attach sender info from MongoDB
    const enriched = (messages || []).map((msg) => ({
      ...msg,
      users: msg.sender_id === meId
        ? { id: meId, username: me.username, avatar: me.avatar }
        : { id: otherId, username: other.username, avatar: other.avatar },
    }));

    return NextResponse.json({ messages: enriched, chatId });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// POST /api/messages/[conversationId]  body: { senderUid, receiverUid, text }
export async function POST(req: NextRequest, { params }: { params: Promise<{ conversationId: string }> }) {
  try {
    await connectDB();
    await params;
    const { senderUid, receiverUid, text } = await req.json();
    if (!text?.trim()) return NextResponse.json({ error: "Text required" }, { status: 400 });

    const [sender, receiver] = await Promise.all([
      User.findOne({ firebaseUid: senderUid }).lean() as any,
      User.findOne({ firebaseUid: receiverUid }).lean() as any,
    ]);
    if (!sender || !receiver) return NextResponse.json({ error: "User not found" }, { status: 404 });

    const senderId = sender._id.toString();
    const receiverId = receiver._id.toString();
    const chatId = await getOrCreateChat(senderId, receiverId);

    const { data: message, error } = await getSupabase()
      .from("messages")
      .insert({ chat_id: chatId, sender_id: senderId, text: text.trim() })
      .select("id, text, seen, created_at, sender_id")
      .single();

    if (error) throw new Error(error.message);

    return NextResponse.json({
      message: {
        ...message,
        users: { id: senderId, username: sender.username, avatar: sender.avatar },
      },
      chatId,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
