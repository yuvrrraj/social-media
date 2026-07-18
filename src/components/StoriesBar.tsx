"use client";
import Image from "next/image";
import Link from "next/link";

const MOCK_STORIES = [
  { id: "1", username: "your_story", avatar: "/default-avatar.png", isOwn: true },
];

export default function StoriesBar({ users = [] }: { users?: any[] }) {
  const stories = [
    { id: "own", username: "Your Story", avatar: "/default-avatar.png", isOwn: true },
    ...users.map((u) => ({ id: u._id, username: u.username, avatar: u.avatar || "/default-avatar.png", isOwn: false })),
  ];

  return (
    <div className="flex gap-4 px-4 py-3 overflow-x-auto scrollbar-hide border-b border-zinc-800">
      {stories.map((s) => (
        <Link key={s.id} href={s.isOwn ? "/create" : `/profile/${s.username}`} className="flex flex-col items-center gap-1 min-w-[60px]">
          <div className={`w-14 h-14 rounded-full p-0.5 ${s.isOwn ? "bg-zinc-700" : "bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-600"}`}>
            <div className="w-full h-full rounded-full overflow-hidden border-2 border-black">
              <Image src={s.avatar} alt={s.username} width={56} height={56} className="w-full h-full object-cover" />
            </div>
          </div>
          {s.isOwn && (
            <div className="relative">
              <span className="text-xs text-zinc-400 truncate max-w-[56px] block text-center">Your Story</span>
            </div>
          )}
          {!s.isOwn && (
            <span className="text-xs text-zinc-300 truncate max-w-[56px] block text-center">{s.username}</span>
          )}
        </Link>
      ))}
    </div>
  );
}
