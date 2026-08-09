import { NextRequest } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Message from "@/models/Message";
import User from "@/models/User";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const uid = url.searchParams.get("uid");
  const withUid = url.searchParams.get("with");

  if (!uid || !withUid) {
    return new Response("Missing params", { status: 400 });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      try {
        await connectDB();
        const [me, other] = await Promise.all([
          User.findOne({ firebaseUid: uid }).lean() as any,
          User.findOne({ firebaseUid: withUid }).lean() as any,
        ]);

        if (!me || !other) {
          controller.close();
          return;
        }

        const convId = [me._id.toString(), other._id.toString()].sort().join("_");
        let lastCheck = new Date();

        // send initial ping
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "connected" })}\n\n`));

        const interval = setInterval(async () => {
          try {
            // new messages
            const newMsgs = await Message.find({
              conversationId: convId,
              createdAt: { $gt: lastCheck },
            })
              .populate("senderId", "username avatar")
              .lean();

            if (newMsgs.length > 0) {
              lastCheck = new Date();
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ type: "messages", messages: newMsgs })}\n\n`)
              );
              // mark as seen
              await Message.updateMany(
                { conversationId: convId, senderId: { $ne: me._id }, seen: false },
                { $set: { seen: true } }
              );
            }

            // typing indicator
            const typingKey = `typing_${convId}_${other._id}`;
            const typingData = (global as any)[typingKey];
            if (typingData && Date.now() - typingData < 3000) {
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ type: "typing", isTyping: true })}\n\n`)
              );
            } else {
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ type: "typing", isTyping: false })}\n\n`)
              );
            }
          } catch {
            clearInterval(interval);
            controller.close();
          }
        }, 800);

        // cleanup after 5 min
        setTimeout(() => {
          clearInterval(interval);
          controller.close();
        }, 300000);

      } catch {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
