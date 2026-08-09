"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import PostCard from "@/components/PostCard";

export default function PostDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [post, setPost] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/posts/${id}`)
      .then((r) => r.json())
      .then((d) => { setPost(d.post || null); setLoading(false); })
      .catch(() => setLoading(false));
  }, [id]);

  return (
    <div className="max-w-xl mx-auto pb-20">
      <div className="sticky top-0 bg-black border-b border-zinc-800 px-4 py-3 flex items-center gap-3 z-10">
        <button onClick={() => router.back()} className="text-white">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12H5M12 5l-7 7 7 7" />
          </svg>
        </button>
        <span className="font-semibold text-white">Post</span>
      </div>

      {loading && (
        <div className="flex justify-center py-20">
          <div className="w-6 h-6 border-2 border-zinc-600 border-t-white rounded-full animate-spin" />
        </div>
      )}

      {!loading && !post && (
        <div className="text-center py-20 text-zinc-500">Post not found</div>
      )}

      {post && <PostCard post={post} />}
    </div>
  );
}
