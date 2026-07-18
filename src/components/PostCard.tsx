"use client";
import Image from "next/image";
import Link from "next/link";
import { useState, useRef } from "react";

export default function PostCard({ post }: { post: any }) {
  const [likes, setLikes] = useState(post.likes || 0);
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<any[]>(post.comments || []);
  const [commentText, setCommentText] = useState("");
  const [imgIdx, setImgIdx] = useState(0);
  const lastTap = useRef(0);

  async function handleLike() {
    if (liked) return;
    setLiked(true);
    setLikes((l: number) => l + 1);
    await fetch(`/api/posts/${post._id}/like`, { method: "POST" });
  }

  function handleDoubleTap() {
    const now = Date.now();
    if (now - lastTap.current < 300) handleLike();
    lastTap.current = now;
  }

  async function handleComment(e: React.FormEvent) {
    e.preventDefault();
    if (!commentText.trim()) return;
    const res = await fetch(`/api/posts/${post._id}/comment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: commentText }),
    });
    if (res.ok) {
      const data = await res.json();
      setComments((c) => [...c, data.comment]);
      setCommentText("");
    }
  }

  const images = post.images || [];

  return (
    <div className="bg-black border-b border-zinc-800">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2.5">
        <Link href={`/profile/${post.user?.username}`} className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full ring-2 ring-pink-500 ring-offset-1 ring-offset-black overflow-hidden">
            <Image
              src={post.user?.avatar || "/default-avatar.png"}
              alt={post.user?.username || "user"}
              width={32}
              height={32}
              className="w-full h-full object-cover"
            />
          </div>
          <span className="font-semibold text-sm text-white">{post.user?.username}</span>
        </Link>
        <button className="text-white text-xl px-1">⋯</button>
      </div>

      {/* Image carousel */}
      {images.length > 0 && (
        <div className="relative" onClick={handleDoubleTap}>
          <Image
            src={images[imgIdx]}
            alt="post"
            width={600}
            height={600}
            className="w-full object-cover max-h-[500px]"
          />
          {images.length > 1 && (
            <>
              <div className="absolute top-2 right-2 bg-black/60 text-white text-xs px-2 py-0.5 rounded-full">
                {imgIdx + 1}/{images.length}
              </div>
              {imgIdx > 0 && (
                <button onClick={(e) => { e.stopPropagation(); setImgIdx(i => i - 1); }}
                  className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/50 rounded-full w-7 h-7 flex items-center justify-center text-white">‹</button>
              )}
              {imgIdx < images.length - 1 && (
                <button onClick={(e) => { e.stopPropagation(); setImgIdx(i => i + 1); }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/50 rounded-full w-7 h-7 flex items-center justify-center text-white">›</button>
              )}
            </>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="px-3 pt-2.5 pb-1">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-4">
            <button onClick={handleLike} className={`text-2xl transition-transform active:scale-125 ${liked ? "text-red-500" : "text-white"}`}>
              {liked ? "❤️" : "🤍"}
            </button>
            <button onClick={() => setShowComments(!showComments)} className="text-2xl text-white">💬</button>
            <button className="text-2xl text-white">📤</button>
          </div>
          <button onClick={() => setSaved(!saved)} className={`text-2xl ${saved ? "text-yellow-400" : "text-white"}`}>
            {saved ? "🔖" : "🏷️"}
          </button>
        </div>

        {/* Likes */}
        <p className="text-sm font-semibold text-white">{likes.toLocaleString()} likes</p>

        {/* Caption */}
        {post.caption && (
          <p className="text-sm text-white mt-1">
            <Link href={`/profile/${post.user?.username}`} className="font-semibold mr-1">{post.user?.username}</Link>
            {post.caption}
          </p>
        )}

        {/* Comments preview */}
        {comments.length > 0 && !showComments && (
          <button onClick={() => setShowComments(true)} className="text-zinc-500 text-sm mt-1">
            View all {comments.length} comment{comments.length > 1 ? "s" : ""}
          </button>
        )}

        {/* Comments expanded */}
        {showComments && (
          <div className="mt-2 space-y-1.5">
            {comments.map((c, i) => (
              <p key={i} className="text-sm text-white">
                <span className="font-semibold mr-1">{c.username || "user"}</span>{c.text}
              </p>
            ))}
          </div>
        )}

        {/* Add comment */}
        <form onSubmit={handleComment} className="flex items-center gap-2 mt-2 border-t border-zinc-800 pt-2">
          <input
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder="Add a comment..."
            className="flex-1 bg-transparent text-sm text-white placeholder-zinc-600 outline-none"
          />
          {commentText && (
            <button type="submit" className="text-blue-400 text-sm font-semibold">Post</button>
          )}
        </form>

        {/* Time */}
        <p className="text-zinc-600 text-xs mt-1.5">
          {post.createdAt ? new Date(post.createdAt).toLocaleDateString("en-US", { month: "long", day: "numeric" }) : ""}
        </p>
      </div>
    </div>
  );
}
