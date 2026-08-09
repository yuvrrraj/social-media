"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import { auth } from "@/lib/firebase";
import { DEFAULT_AVATAR } from "@/lib/constants";

interface Props {
  url: string;
  title?: string;
  onClose: () => void;
}

export default function ShareSheet({ url, title, onClose }: Props) {
  const [me, setMe] = useState<any>(null);
  const [followers, setFollowers] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [sending, setSending] = useState<string | null>(null);
  const [sent, setSent] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    auth.onAuthStateChanged(async (u) => {
      if (!u) return;
      // fetch fresh user data (lightweight — no posts)
      const res = await fetch(`/api/users/${u.uid}?minimal=1`);
      if (!res.ok) return;
      const d = await res.json();
      const user = d.user;
      if (!user) return;
      setMe({ ...user, _id: user._id?.toString(), firebaseUid: u.uid });

      // fetch followers+following in one batch call
      const ids = [
        ...(user.followers || []).map((id: any) => id?.toString()),
        ...(user.following || []).map((id: any) => id?.toString()),
      ].filter(Boolean);
      const unique = [...new Set(ids)] as string[];
      if (!unique.length) return;

      const batchRes = await fetch("/api/users/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: unique }),
      });
      if (batchRes.ok) {
        const bd = await batchRes.json();
        setFollowers((bd.users || []).map((u: any) => ({ ...u, _id: u._id?.toString() })));
      }
    });
  }, []);

  async function sendToUser(target: any) {
    if (!me || sending) return;
    const targetId = target._id?.toString();
    setSending(targetId);
    try {
      // use the server API so chatId is built consistently server-side
      await fetch("/api/messages/new", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          senderUid: me.firebaseUid,
          receiverUid: target.firebaseUid,
          text: url,
        }),
      });
      setSent((s) => new Set(s).add(targetId));
    } catch {
      // silent fail
    }
    setSending(null);
  }

  function handleCopy() {
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleNativeShare() {
    if (navigator.share) {
      navigator.share({ title: title || "Check this out", url });
    } else {
      handleCopy();
    }
  }

  const filtered = followers.filter((u) =>
    u.username?.toLowerCase().includes(search.toLowerCase()) ||
    u.name?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60" onClick={onClose}>
      <div className="bg-zinc-900 w-full max-w-md rounded-t-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 bg-zinc-700 rounded-full" />
        </div>

        <p className="text-center text-sm font-semibold text-white pb-3">Share</p>

        <div className="flex gap-3 px-4 pb-4">
          <button
            onClick={handleCopy}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-zinc-800 hover:bg-zinc-700 rounded-xl text-sm text-white transition-colors"
          >
            {copied ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5" /></svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>
            )}
            {copied ? "Copied!" : "Copy Link"}
          </button>
          <button
            onClick={handleNativeShare}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-zinc-800 hover:bg-zinc-700 rounded-xl text-sm text-white transition-colors"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" />
              <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" /><line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
            </svg>
            Share
          </button>
        </div>

        {followers.length === 0 && me && (
          <p className="text-center text-zinc-500 text-xs pb-4">No followers/following yet</p>
        )}
        {!me && (
          <div className="flex justify-center pb-4">
            <div className="w-5 h-5 border-2 border-zinc-600 border-t-white rounded-full animate-spin" />
          </div>
        )}

        {followers.length > 0 && (
          <>
            <div className="px-4 pb-2">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search..."
                className="w-full px-3 py-2 bg-zinc-800 rounded-xl text-sm text-white placeholder-zinc-500 focus:outline-none border border-zinc-700"
              />
            </div>
            <div className="overflow-x-auto flex gap-4 px-4 pb-5 pt-1" style={{ scrollbarWidth: "none" }}>
              {filtered.map((u) => {
                const uid = u._id?.toString();
                return (
                  <button
                    key={uid}
                    onClick={() => sendToUser(u)}
                    disabled={!!sending || sent.has(uid)}
                    className="flex flex-col items-center gap-1.5 shrink-0 w-16"
                  >
                    <div className="relative">
                      <Image
                        src={u.avatar || DEFAULT_AVATAR}
                        alt={u.username}
                        width={52}
                        height={52}
                        className="rounded-full object-cover border-2 border-zinc-700"
                      />
                      {sent.has(uid) && (
                        <div className="absolute inset-0 rounded-full bg-black/60 flex items-center justify-center">
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5" /></svg>
                        </div>
                      )}
                      {sending === uid && (
                        <div className="absolute inset-0 rounded-full bg-black/60 flex items-center justify-center">
                          <div className="w-4 h-4 border-2 border-zinc-400 border-t-white rounded-full animate-spin" />
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-zinc-300 truncate w-full text-center">{u.username}</p>
                    <span className={`text-xs font-semibold ${sent.has(uid) ? "text-green-400" : "text-blue-400"}`}>
                      {sent.has(uid) ? "Sent" : "Send"}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        )}

        <button onClick={onClose} className="w-full py-4 text-zinc-400 text-sm border-t border-zinc-800">
          Cancel
        </button>
      </div>
    </div>
  );
}
