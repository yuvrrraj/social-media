"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { auth } from "@/lib/firebase";
import { DEFAULT_AVATAR } from "@/lib/constants";

function timeAgo(date: string) {
  const s = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

export default function NotificationsPage() {
  const [notifs, setNotifs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = auth.onAuthStateChanged(async (u) => {
      if (!u) return;
      const res = await fetch(`/api/notifications?uid=${u.uid}`);
      if (res.ok) {
        const data = await res.json();
        setNotifs(data.notifications || []);
      }
      setLoading(false);
    });
    return () => unsub();
  }, []);

  function getText(n: any) {
    if (n.type === "like") return "liked your post";
    if (n.type === "comment") return "commented on your post";
    if (n.type === "follow") return "started following you";
    if (n.type === "message") return "sent you a message";
    return "";
  }

  return (
    <div className="max-w-xl mx-auto pb-20">
      <div className="sticky top-0 bg-black border-b border-zinc-800 px-4 py-3 z-10">
        <h1 className="text-lg font-bold">Notifications</h1>
      </div>

      {loading && (
        <div className="divide-y divide-zinc-900 animate-pulse">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="flex items-center gap-3 px-4 py-3">
              <div className="w-11 h-11 rounded-full bg-zinc-800 shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="w-48 h-3 bg-zinc-800 rounded" />
                <div className="w-24 h-3 bg-zinc-800 rounded" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && notifs.length === 0 && (
        <div className="text-center py-20 text-zinc-500">
          <p className="text-4xl mb-3">🔔✅</p>
          <p>No notifications yet</p>
        </div>
      )}

      <div className="divide-y divide-zinc-900">
        {notifs.map((n) => (
          <div key={n._id} className={`flex items-center gap-3 px-4 py-3 ${!n.read ? "bg-zinc-900/50" : ""}`}>
            <Link href={`/profile/${n.fromUser?.username}`}>
              <Image
                src={n.fromUser?.avatar || DEFAULT_AVATAR}
                alt={n.fromUser?.username || ""}
                width={44} height={44}
                className="rounded-full w-11 h-11 object-cover shrink-0"
              />
            </Link>
            <p className="text-sm text-white flex-1">
              <Link href={`/profile/${n.fromUser?.username}`} className="font-semibold">
                {n.fromUser?.username}
              </Link>
              {" "}{getText(n)}
              <span className="text-zinc-500 ml-1">{timeAgo(n.createdAt)}</span>
            </p>
            {(n.type === "like" || n.type === "comment") && n.postId && (
              <div className="w-10 h-10 bg-zinc-800 rounded shrink-0 flex items-center justify-center">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#71717a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <path d="M3 9h18M9 21V9" />
                </svg>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
