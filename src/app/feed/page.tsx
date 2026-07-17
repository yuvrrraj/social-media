"use client";
import { useEffect, useState } from "react";
import PostCard from "@/components/PostCard";

export default function FeedPage() {
  const [posts, setPosts] = useState<any[]>([]);
  const [page, setPage] = useState(1);

  useEffect(() => {
    fetch(`/api/posts?page=${page}&limit=20`)
      .then((r) => r.json())
      .then((data) => setPosts((prev) => [...prev, ...data.posts]));
  }, [page]);

  return (
    <div className="max-w-xl mx-auto py-6 space-y-4">
      {posts.map((post: any) => (
        <PostCard key={post._id} post={post} />
      ))}
      <button
        onClick={() => setPage((p) => p + 1)}
        className="w-full py-2 text-zinc-400 hover:text-white"
      >
        Load more
      </button>
    </div>
  );
}
