"use client";
import Image from "next/image";
import { useState } from "react";

export default function PostCard({ post }: { post: any }) {
  const [likes, setLikes] = useState(post.likes);

  async function handleLike() {
    setLikes((l: number) => l + 1);
    await fetch(`/api/posts/${post._id}/like`, { method: "POST" });
  }

  return (
    <div className="bg-zinc-900 rounded-2xl overflow-hidden border border-zinc-800">
      <div className="flex items-center gap-3 p-4">
        <Image
          src={post.user?.avatar || "/default-avatar.png"}
          alt={post.user?.username}
          width={36}
          height={36}
          className="rounded-full object-cover"
        />
        <span className="font-semibold text-white">{post.user?.username}</span>
      </div>
      {post.images?.[0] && (
        <Image
          src={post.images[0]}
          alt="post"
          width={600}
          height={600}
          className="w-full object-cover"
        />
      )}
      <div className="p-4 space-y-2">
        <button onClick={handleLike} className="text-white hover:text-red-500">
          ❤️ {likes}
        </button>
        {post.caption && <p className="text-zinc-300 text-sm">{post.caption}</p>}
      </div>
    </div>
  );
}
