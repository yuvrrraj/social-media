"use client";
import { useEffect, useState, useRef } from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { auth } from "@/lib/firebase";
import { DEFAULT_AVATAR } from "@/lib/constants";
import { Suspense } from "react";
import ShareSheet from "@/components/ShareSheet";

export default function ReelsPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center h-screen"><div className="w-6 h-6 border-2 border-zinc-600 border-t-white rounded-full animate-spin" /></div>}>
      <ReelsContent />
    </Suspense>
  );
}

function ReelsContent() {
  const [reels, setReels] = useState<any[]>([]);
  const [uid, setUid] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const searchParams = useSearchParams();
  const targetId = searchParams.get("id");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    auth.onAuthStateChanged((u) => setUid(u?.uid || null));
  }, []);

  useEffect(() => {
    // load from cache instantly
    try {
      const cached = sessionStorage.getItem("reels_cache");
      if (cached) { setReels(JSON.parse(cached)); setLoading(false); }
    } catch {}
    fetch("/api/reels")
      .then((r) => r.json())
      .then((d) => {
        const data = d.reels || [];
        setReels(data);
        setLoading(false);
        try { sessionStorage.setItem("reels_cache", JSON.stringify(data)); } catch {}
      });
  }, []);

  // scroll to target reel after load — wait for DOM to paint
  useEffect(() => {
    if (!targetId || !reels.length) return;
    const idx = reels.findIndex((r) => r._id === targetId);
    if (idx < 0) return;
    // rAF x2 ensures the snap container has rendered all children
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const el = containerRef.current?.children[idx] as HTMLElement;
      if (el) el.scrollIntoView({ behavior: "instant", block: "start" });
    }));
  }, [targetId, reels]);

  if (loading) return (
    <div className="flex items-center justify-center h-screen text-zinc-500">
      <div className="w-6 h-6 border-2 border-zinc-600 border-t-white rounded-full animate-spin" />
    </div>
  );

  if (reels.length === 0) return (
    <div className="flex items-center justify-center h-screen text-zinc-500">
      <div className="text-center space-y-3">
        <p className="text-5xl">🎬</p>
        <p>No reels yet</p>
        <button onClick={() => window.location.href = "/create"} className="text-blue-400 text-sm">Upload the first reel</button>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-10 bg-black">
      <div ref={containerRef} className="w-full h-full overflow-y-scroll snap-y snap-mandatory" style={{ scrollbarWidth: "none" }}>
        {reels.map((reel) => <ReelItem key={reel._id} reel={reel} uid={uid} />)}
      </div>
    </div>
  );
}

function ReelItem({ reel, uid }: { reel: any; uid: string | null }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [liked, setLiked] = useState(false);
  const [likes, setLikes] = useState(reel.likes || 0);
  const [muted, setMuted] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<any[]>(reel.comments || []);
  const [commentsCount, setCommentsCount] = useState(reel.commentsCount || 0);
  const [commentText, setCommentText] = useState("");
  const [commentSending, setCommentSending] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [reposted, setReposted] = useState(reel.isReposted || false);
  const [repostsCount, setRepostsCount] = useState(reel.repostsCount || 0);
  const viewedRef = useRef(false);

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        videoRef.current?.play();
        if (!viewedRef.current && uid) {
          viewedRef.current = true;
          fetch(`/api/reels/${reel._id}/view`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid }) }).catch(() => {});
        }
      } else {
        videoRef.current?.pause();
      }
    }, { threshold: 0.6 });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [reel._id, uid]);

  async function handleLike() {
    if (!uid) return;
    setLiked((l) => !l);
    setLikes((n: number) => liked ? n - 1 : n + 1);
    const res = await fetch(`/api/reels/${reel._id}/like`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ uid }),
    });
    const data = await res.json();
    if (res.ok) { setLiked(data.liked); setLikes(data.likes); }
  }

  async function handleRepost() {
    if (!uid) return;
    setReposted((r: boolean) => !r);
    setRepostsCount((n: number) => reposted ? n - 1 : n + 1);
    const res = await fetch(`/api/reels/${reel._id}/repost`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ uid }),
    });
    const data = await res.json();
    if (res.ok) { setReposted(data.reposted); setRepostsCount(data.repostsCount); }
  }

  async function handleComment(e: React.FormEvent) {
    e.preventDefault();
    if (!commentText.trim() || !uid || commentSending) return;
    setCommentSending(true);
    const res = await fetch(`/api/reels/${reel._id}/comment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ uid, text: commentText }),
    });
    if (res.ok) {
      const data = await res.json();
      setComments((c) => [...c, data.comment]);
      setCommentsCount((n: number) => n + 1);
      setCommentText("");
    }
    setCommentSending(false);
  }

  return (
    <div ref={containerRef} className="snap-start relative w-full h-dvh bg-black overflow-hidden">
        <video
          ref={videoRef}
          src={reel.videoUrl}
          poster={reel.thumbnailUrl || undefined}
          className="w-full h-full object-cover"
          loop
          muted={muted}
          playsInline
          preload="metadata"
          onClick={() => setMuted((m) => !m)}
        />

        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent pointer-events-none" />

        {/* Mute button */}
        <button className="absolute top-3 right-3 bg-black/40 rounded-full p-1.5 backdrop-blur-sm" onClick={() => setMuted((m) => !m)}>
          {muted ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><line x1="23" y1="9" x2="17" y2="15" /><line x1="17" y1="9" x2="23" y2="15" /></svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" /></svg>
          )}
        </button>

        {/* Bottom info */}
        <div className="absolute bottom-20 left-3 right-16 space-y-1.5">
          <button onClick={() => router.push(`/profile/${reel.user?.username}`)} className="flex items-center gap-2">
            <Image src={reel.user?.avatar || DEFAULT_AVATAR} alt="" width={32} height={32} className="rounded-full w-8 h-8 object-cover border border-white/40" />
            <span className="font-semibold text-sm text-white drop-shadow">@{reel.user?.username}</span>
          </button>
          {reel.caption && <p className="text-xs text-zinc-200 drop-shadow line-clamp-2">{reel.caption}</p>}
        </div>

        {/* Right actions */}
        <div className="absolute right-3 bottom-20 flex flex-col gap-5 items-center">
          {/* Like */}
          <button onClick={handleLike} className="flex flex-col items-center gap-0.5">
            <svg width="26" height="26" viewBox="0 0 24 24" fill={liked ? "#ef4444" : "none"} stroke={liked ? "#ef4444" : "white"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
            <span className="text-xs text-white font-medium drop-shadow">{likes}</span>
          </button>

          {/* Comment */}
          <button onClick={() => setShowComments(true)} className="flex flex-col items-center gap-0.5">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            <span className="text-xs text-white font-medium drop-shadow">{commentsCount}</span>
          </button>

          {/* Repost */}
          <button onClick={handleRepost} className="flex flex-col items-center gap-0.5">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={reposted ? "#22c55e" : "white"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17 1l4 4-4 4" /><path d="M3 11V9a4 4 0 0 1 4-4h14" />
              <path d="M7 23l-4-4 4-4" /><path d="M21 13v2a4 4 0 0 1-4 4H3" />
            </svg>
            <span className={`text-xs font-medium drop-shadow ${reposted ? "text-green-400" : "text-white"}`}>{repostsCount}</span>
          </button>

          {/* Share */}
          <button onClick={() => setShowShare(true)} className="flex flex-col items-center gap-0.5">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" />
            </svg>
          </button>

          {/* Views */}
          <div className="flex flex-col items-center gap-0.5">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" />
            </svg>
            <span className="text-xs text-white font-medium drop-shadow">{reel.views || 0}</span>
          </div>
        </div>

      {/* Comments bottom sheet */}
      {showComments && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60" onClick={() => setShowComments(false)}>
          <div className="bg-zinc-900 w-full max-w-md rounded-t-2xl flex flex-col max-h-[70vh]" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800 shrink-0">
              <p className="text-sm font-semibold">Comments</p>
              <button onClick={() => setShowComments(false)} className="text-zinc-400 text-xl leading-none">✕</button>
            </div>
            <div className="overflow-y-auto flex-1 px-4 py-2 space-y-3">
              {comments.length === 0 && <p className="text-zinc-500 text-sm text-center py-6">No comments yet</p>}
              {comments.map((c: any, i: number) => (
                <div key={i} className="flex gap-2">
                  <div className="w-7 h-7 rounded-full bg-zinc-700 shrink-0 flex items-center justify-center text-xs font-bold">
                    {c.username?.[0]?.toUpperCase() || "?"}
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-white mr-1">{c.username}</span>
                    <span className="text-xs text-zinc-300">{c.text}</span>
                  </div>
                </div>
              ))}
            </div>
            <form onSubmit={handleComment} className="flex items-center gap-2 px-4 py-3 border-t border-zinc-800 shrink-0">
              <input
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Add a comment..."
                className="flex-1 bg-zinc-800 rounded-full px-4 py-2 text-sm text-white placeholder-zinc-500 focus:outline-none"
                autoFocus
              />
              <button
                type="submit"
                disabled={!commentText.trim() || commentSending}
                className="text-blue-400 text-sm font-semibold disabled:opacity-40"
              >
                Post
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Share sheet */}
      {showShare && (
        <ShareSheet
          url={`${typeof window !== "undefined" ? window.location.origin : ""}/reels?id=${reel._id}`}
          title={reel.caption || "Check out this reel"}
          onClose={() => setShowShare(false)}
        />
      )}
    </div>
  );
}
