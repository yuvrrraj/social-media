"use client";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";

const MOCK = [
  { id: "1", type: "like", username: "alex", avatar: "/default-avatar.png", text: "liked your photo", time: "2m" },
  { id: "2", type: "follow", username: "sara", avatar: "/default-avatar.png", text: "started following you", time: "1h" },
  { id: "3", type: "comment", username: "mike", avatar: "/default-avatar.png", text: 'commented: "Nice shot! 🔥"', time: "3h" },
];

export default function NotificationsPage() {
  const [notifs] = useState(MOCK);
  const [followed, setFollowed] = useState<string[]>([]);

  return (
    <div className="max-w-xl mx-auto">
      <div className="sticky top-0 bg-black border-b border-zinc-800 px-4 py-3 z-10">
        <h1 className="text-lg font-bold">Notifications</h1>
      </div>

      <div className="divide-y divide-zinc-900">
        {notifs.map((n) => (
          <div key={n.id} className="flex items-center gap-3 px-4 py-3">
            <Link href={`/profile/${n.username}`}>
              <Image src={n.avatar} alt={n.username} width={44} height={44} className="rounded-full w-11 h-11 object-cover" />
            </Link>
            <p className="text-sm text-white flex-1">
              <Link href={`/profile/${n.username}`} className="font-semibold">{n.username}</Link>
              {" "}{n.text}
              <span className="text-zinc-500 ml-1">{n.time}</span>
            </p>
            {n.type === "follow" && (
              <button
                onClick={() => setFollowed((f) => f.includes(n.id) ? f.filter(x => x !== n.id) : [...f, n.id])}
                className={`text-xs px-3 py-1.5 rounded-lg font-semibold ${followed.includes(n.id) ? "bg-zinc-700 text-white" : "bg-blue-600 hover:bg-blue-700 text-white"}`}
              >
                {followed.includes(n.id) ? "Following" : "Follow"}
              </button>
            )}
          </div>
        ))}
      </div>

      {notifs.length === 0 && (
        <div className="text-center py-20 text-zinc-500">
          <p className="text-4xl mb-3">🔔</p>
          <p>No notifications yet</p>
        </div>
      )}
    </div>
  );
}
