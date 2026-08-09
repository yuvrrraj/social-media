"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { auth } from "@/lib/firebase";
import { supabase } from "@/lib/supabase";
import { DEFAULT_AVATAR } from "@/lib/constants";

// extract post/reel id from both absolute and relative URLs
function parseSharedUrl(text: string): { id: string; type: "posts" | "reels" } | null {
  const postMatch = text.match(/\/posts\/([a-f0-9]{24})/);
  if (postMatch) return { id: postMatch[1], type: "posts" };
  const reelMatch = text.match(/[?&]id=([a-f0-9]{24})/) || text.match(/\/reels\/([a-f0-9]{24})/);
  if (reelMatch && text.includes("/reels")) return { id: reelMatch[1], type: "reels" };
  return null;
}

function SharedContentPreview({ url }: { url: string }) {
  const [preview, setPreview] = useState<any>(null);
  const parsed = parseSharedUrl(url);

  useEffect(() => {
    if (!parsed) return;
    fetch(`/api/${parsed.type}/${parsed.id}`)
      .then((r) => r.ok ? r.json() : null)
      .then((d) => {
        const item = d?.post || d?.reel;
        if (item) setPreview({ ...item, type: parsed.type });
      });
  }, [url]); // eslint-disable-line

  if (!parsed) return <span className="break-all">{url}</span>;

  const href = parsed.type === "posts" ? `/posts/${parsed.id}` : `/reels?id=${parsed.id}`;

  if (!preview) {
    return (
      <Link href={href} className="block w-48 rounded-xl overflow-hidden border border-zinc-700 bg-zinc-800 animate-pulse">
        <div className="w-full h-32 bg-zinc-700" />
        <div className="p-2"><div className="h-3 bg-zinc-700 rounded w-3/4" /></div>
      </Link>
    );
  }

  const thumb = preview.mediaUrl || preview.thumbnailUrl;
  const caption = preview.caption || "";
  const username = preview.user?.username || preview.userId?.username || "";

  return (
    <Link href={href} className="block w-48 rounded-xl overflow-hidden border border-zinc-700 bg-zinc-900 hover:border-zinc-500 transition-colors">
      {thumb && (
        <div className="relative w-full h-32">
          <Image src={thumb} alt={caption} fill className="object-cover" />
          {preview.type === "reels" && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/30">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="white"><polygon points="5 3 19 12 5 21 5 3" /></svg>
            </div>
          )}
        </div>
      )}
      <div className="px-2 py-1.5">
        {username && <p className="text-xs text-zinc-400">@{username}</p>}
        {caption && <p className="text-xs text-white truncate">{caption}</p>}
        <p className="text-xs text-blue-400 mt-0.5">{preview.type === "posts" ? "View Post" : "View Reel"} →</p>
      </div>
    </Link>
  );
}

export default function ChatPage() {
  const { username } = useParams<{ username: string }>();
  const router = useRouter();
  const [me, setMe] = useState<any>(null);
  const [other, setOther] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [chatId, setChatId] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [isTyping, setIsTyping] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const typingTimeout = useRef<NodeJS.Timeout | null>(null);
  const channelRef = useRef<any>(null);
  const meRef = useRef<any>(null);
  const otherRef = useRef<any>(null);
  const chatIdRef = useRef<string | null>(null);

  // load both users in parallel, skip auth delay by reading firebase user directly
  useEffect(() => {
    const unsub = auth.onAuthStateChanged(async (u) => {
      if (!u) return router.push("/login");
      const [meRes, otherRes] = await Promise.all([
        fetch(`/api/users/${u.uid}`),
        fetch(`/api/users/${username}?by=username`),
      ]);
      const [meData, otherData] = await Promise.all([meRes.json(), otherRes.json()]);
      const meUser = { ...meData.user, firebaseUid: u.uid, _id: meData.user?._id?.toString() };
      const otherUser = { ...otherData.user, _id: otherData.user?._id?.toString() };
      setMe(meUser);
      setOther(otherUser);
      meRef.current = meUser;
      otherRef.current = otherUser;
    });
    return () => unsub();
  }, [username, router]);

  // load initial messages
  useEffect(() => {
    if (!me || !other) return;
    fetch(`/api/messages/new?uid=${me.firebaseUid}&with=${other.firebaseUid}`)
      .then((r) => r.json())
      .then((data) => {
        setMessages((data.messages || []).map((m: any) => ({ ...m, sender_id: m.sender_id?.toString() })));
        const cid = data.chatId;
        setChatId(cid);
        chatIdRef.current = cid;
        setLoading(false);
      });
  }, [me, other]);

  // Supabase Realtime — only listen for OTHER user's messages
  useEffect(() => {
    if (!chatId || !me) return;
    if (channelRef.current) supabase.removeChannel(channelRef.current);

    const channel = supabase
      .channel(`chat:${chatId}:${me._id}`)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "messages",
        filter: `chat_id=eq.${chatId}`,
      }, (payload) => {
        const newMsg = payload.new as any;
        const senderId = newMsg.sender_id?.toString();
        const myId = meRef.current?._id?.toString();

        // skip own messages — already shown as optimistic
        if (senderId === myId) return;

        const senderInfo = {
          id: otherRef.current._id,
          username: otherRef.current.username,
          avatar: otherRef.current.avatar,
        };
        setMessages((prev) => {
          if (prev.some((m) => m.id === newMsg.id)) return prev;
          return [...prev, { ...newMsg, sender_id: senderId, users: senderInfo }];
        });
        // mark as seen
        supabase.from("messages").update({ seen: true }).eq("id", newMsg.id);
      })
      .on("broadcast", { event: "typing" }, () => {
        setIsTyping(true);
        if (typingTimeout.current) clearTimeout(typingTimeout.current);
        typingTimeout.current = setTimeout(() => setIsTyping(false), 2500);
      })
      .subscribe();

    channelRef.current = channel;
    return () => { supabase.removeChannel(channel); };
  }, [chatId, me]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  function handleTextChange(e: React.ChangeEvent<HTMLInputElement>) {
    setText(e.target.value);
    if (channelRef.current) {
      channelRef.current.send({ type: "broadcast", event: "typing", payload: {} });
    }
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || !me || !other) return;

    // show instantly
    const tempId = `temp_${Date.now()}`;
    const optimistic = {
      id: tempId,
      text: trimmed,
      sender_id: me._id,
      users: { id: me._id, username: me.username, avatar: me.avatar },
      created_at: new Date().toISOString(),
      optimistic: true,
    };
    setMessages((prev) => [...prev, optimistic]);
    setText("");

    const res = await fetch(`/api/messages/new`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ senderUid: me.firebaseUid, receiverUid: other.firebaseUid, text: trimmed }),
    });
    const data = await res.json();

    if (res.ok) {
      if (data.chatId && !chatIdRef.current) {
        setChatId(data.chatId);
        chatIdRef.current = data.chatId;
      }
      // confirm optimistic message
      setMessages((prev) => prev.map((m) =>
        m.id === tempId ? { ...data.message, sender_id: data.message.sender_id?.toString(), users: { id: me._id, username: me.username, avatar: me.avatar } } : m
      ));
    } else {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
    }
  }

  if (!other && loading) return (
    <div className="max-w-xl mx-auto flex flex-col h-dvh">
      <div className="flex items-center gap-3 px-4 py-3 border-b border-zinc-800 animate-pulse">
        <div className="w-9 h-9 rounded-full bg-zinc-800" />
        <div className="w-24 h-4 bg-zinc-800 rounded" />
      </div>
      <div className="flex-1" />
    </div>
  );

  return (
    <div className="max-w-xl mx-auto flex flex-col h-dvh">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-zinc-800 shrink-0">
        <button onClick={() => router.push("/messages")} className="text-zinc-400 hover:text-white mr-1">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12H5M12 5l-7 7 7 7" />
          </svg>
        </button>
        <button onClick={() => router.push(`/profile/${other?.username}`)} className="flex items-center gap-2">
          <Image src={other?.avatar || DEFAULT_AVATAR} alt={other?.username || ""} width={36} height={36} className="rounded-full object-cover w-9 h-9" />
          <div className="text-left">
            <p className="font-semibold text-sm leading-tight">{other?.username}</p>
            {isTyping && <p className="text-xs text-zinc-400">typing...</p>}
          </div>
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
        {!loading && messages.length === 0 && (
          <p className="text-center text-zinc-600 text-sm py-8">No messages yet. Say hi! 👋</p>
        )}
        {messages.map((msg) => {
          const isMine = msg.sender_id?.toString() === me?._id?.toString();
          return (
            <div key={msg.id} className={`flex ${isMine ? "justify-end" : "justify-start"} gap-2`}>
              {!isMine && (
                <Image src={msg.users?.avatar || DEFAULT_AVATAR} alt="" width={28} height={28} className="rounded-full object-cover w-7 h-7 self-end shrink-0" />
              )}
              <div className={`max-w-[70%] rounded-2xl text-sm ${isMine ? `bg-blue-600 text-white rounded-br-sm ${msg.optimistic ? "opacity-60" : ""}` : "bg-zinc-800 text-white rounded-bl-sm"} ${
                parseSharedUrl(msg.text || "") ? "p-1 !bg-transparent" : "px-3 py-2"
              }`}>
                {parseSharedUrl(msg.text || "") ? (
                  <SharedContentPreview url={msg.text} />
                ) : (
                  <span>{msg.text}</span>
                )}
              </div>
            </div>
          );
        })}

        {isTyping && (
          <div className="flex justify-start gap-2">
            <Image src={other?.avatar || DEFAULT_AVATAR} alt="" width={28} height={28} className="rounded-full object-cover w-7 h-7 self-end shrink-0" />
            <div className="bg-zinc-800 px-4 py-3 rounded-2xl rounded-bl-sm flex gap-1 items-center">
              <span className="w-1.5 h-1.5 bg-zinc-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
              <span className="w-1.5 h-1.5 bg-zinc-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
              <span className="w-1.5 h-1.5 bg-zinc-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <form onSubmit={handleSend} className="flex items-center gap-2 px-4 py-3 border-t border-zinc-800 shrink-0">
        <input
          value={text}
          onChange={handleTextChange}
          onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend(e as any)}
          placeholder="Message..."
          className="flex-1 bg-zinc-900 border border-zinc-700 rounded-full px-4 py-2 text-sm focus:outline-none focus:border-zinc-500"
          autoFocus
        />
        <button
          type="submit"
          disabled={!text.trim()}
          className="w-9 h-9 bg-blue-600 rounded-full flex items-center justify-center disabled:opacity-40 hover:bg-blue-700 transition-colors shrink-0"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" />
          </svg>
        </button>
      </form>
    </div>
  );
}
