"use client";
import { useEffect, useState, useRef } from "react";
import PostCard from "@/components/PostCard";
import StoriesBar from "@/components/StoriesBar";
import Link from "next/link";

function UploadBanner() {
  const [state, setState] = useState<{ label: string; pct: number; stage: string; done: boolean; error: string } | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const startRef = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  function read() {
    try {
      const raw = sessionStorage.getItem("upload_progress");
      if (!raw) return;
      const s = JSON.parse(raw);
      setState(s);
      if (s.done || s.error) {
        if (timerRef.current) clearInterval(timerRef.current);
        if (s.done) setTimeout(() => { sessionStorage.removeItem("upload_progress"); setState(null); }, 2500);
      }
    } catch {}
  }

  useEffect(() => {
    read();
    startRef.current = Date.now();
    timerRef.current = setInterval(() => setElapsed(Math.floor((Date.now() - startRef.current) / 1000)), 1000);
    window.addEventListener("upload_progress", read);
    return () => {
      window.removeEventListener("upload_progress", read);
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  if (!state) return null;

  return (
    <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-sm">
      <div className={`rounded-2xl px-4 py-3 shadow-xl border ${
        state.error ? "bg-zinc-900 border-red-500/40" : state.done ? "bg-zinc-900 border-green-500/40" : "bg-zinc-900 border-zinc-700"
      }`}>
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            {state.done ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
            ) : state.error ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
            ) : (
              <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
            )}
            <span className="text-sm font-semibold text-white">
              {state.error ? `${state.label} failed` : state.done ? `${state.label} shared!` : `Sharing ${state.label}...`}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {!state.done && !state.error && (
              <span className="text-xs text-zinc-400">{elapsed}s</span>
            )}
            <span className={`text-xs font-bold ${
              state.error ? "text-red-400" : state.done ? "text-green-400" : "text-blue-400"
            }`}>
              {state.error ? "Error" : `${state.pct}%`}
            </span>
          </div>
        </div>
        {!state.error && (
          <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                state.done ? "bg-green-500" : "bg-blue-500"
              }`}
              style={{ width: `${state.pct}%` }}
            />
          </div>
        )}
        {(state.stage || state.error) && (
          <p className={`text-xs mt-1.5 ${ state.error ? "text-red-400" : "text-zinc-500"}`}>
            {state.error || state.stage}
          </p>
        )}
      </div>
    </div>
  );
}


function ReelsStrip({ reels }: { reels: any[] }) {
  if (!reels.length) return null;
  return (
    <div className="border-b border-zinc-800 py-3">
      <div className="flex items-center justify-between px-4 mb-2">
        <span className="text-sm font-semibold text-white">Reels</span>
        <Link href="/reels" className="text-xs text-blue-400 font-medium">See all</Link>
      </div>
      <div className="flex gap-2.5 px-4 overflow-x-auto" style={{ scrollbarWidth: "none" }}>
        {reels.map((reel) => (
          <button
            key={reel._id}
            onClick={() => { window.location.href = `/reels?id=${reel._id}`; }}
            className="shrink-0 relative rounded-xl overflow-hidden bg-zinc-900"
            style={{ width: 110, height: 180 }}
          >
            {reel.thumbnailUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={reel.thumbnailUrl} alt="" className="w-full h-full object-cover" />
            ) : (
              <video src={reel.videoUrl} className="w-full h-full object-cover" preload="metadata" muted playsInline />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
            {/* Play icon */}
            <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/50 flex items-center justify-center">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="white"><polygon points="5 3 19 12 5 21 5 3" /></svg>
            </div>
            {/* Avatar + username */}
            <div className="absolute bottom-2 left-2 right-2 flex items-center gap-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={reel.user?.avatar || "/default-avatar.png"} alt="" className="w-5 h-5 rounded-full object-cover border border-white/40 shrink-0" />
              <span className="text-white text-[10px] font-medium truncate leading-tight">{reel.user?.username}</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function PostSkeleton() {
  return (
    <div className="border-b border-zinc-800 pb-4 mb-2 animate-pulse">
      <div className="flex items-center gap-3 px-4 py-3">
        <div className="w-9 h-9 rounded-full bg-zinc-800" />
        <div className="w-24 h-3 bg-zinc-800 rounded" />
      </div>
      <div className="w-full aspect-square bg-zinc-800" />
      <div className="px-4 pt-3 space-y-2">
        <div className="w-16 h-3 bg-zinc-800 rounded" />
        <div className="w-48 h-3 bg-zinc-800 rounded" />
      </div>
    </div>
  );
}

export default function FeedPage() {
  const [posts, setPosts] = useState<any[]>([]);
  const [reels, setReels] = useState<any[]>([]);
  const [myAvatar, setMyAvatar] = useState<string | undefined>(undefined);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [storiesKey, setStoriesKey] = useState(0);

  async function loadPosts(pageNum: number) {
    if (pageNum === 1) setLoading(false); // don't show spinner on first load if cache exists
    else setLoading(true);
    try {
      const res = await fetch(`/api/posts?page=${pageNum}&limit=10`, { cache: "no-store" });
      const data = await res.json();
      const newPosts = data.posts || [];
      setPosts((prev) => {
        const updated = pageNum === 1 ? newPosts : [...prev, ...newPosts];
        if (pageNum === 1) {
          try { sessionStorage.setItem("feed_posts", JSON.stringify(updated.slice(0, 10))); } catch {}
        }
        return updated;
      });
      if (newPosts.length < 10) setHasMore(false);
      else setHasMore(true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // Load cache instantly to avoid blank flash
    try {
      const cached = sessionStorage.getItem("feed_posts");
      if (cached) setPosts(JSON.parse(cached));
      const u = JSON.parse(sessionStorage.getItem("profile_user") || "null");
      if (u?.avatar) setMyAvatar(u.avatar);
    } catch {}

    setPage(1);
    setHasMore(true);
    loadPosts(1);
    fetch("/api/reels").then((r) => r.json()).then((d) => setReels((d.reels || []).slice(0, 8))).catch(() => {});

    // Reload feed when upload completes
    function onUploadDone() {
      try {
        const raw = sessionStorage.getItem("upload_progress");
        if (!raw) return;
        const s = JSON.parse(raw);
        if (s.done) {
          setTimeout(() => {
            loadPosts(1);
            setStoriesKey((k) => k + 1);
          }, 800);
        }
      } catch {}
    }
    window.addEventListener("upload_progress", onUploadDone);
    return () => window.removeEventListener("upload_progress", onUploadDone);
  }, []);

  useEffect(() => {
    import("@/lib/firebase").then(({ auth }) => {
      auth.onAuthStateChanged(async (firebaseUser) => {
        if (!firebaseUser) return;
        try {
          const cached = sessionStorage.getItem("profile_user");
          if (cached) { const u = JSON.parse(cached); if (u?.avatar) { setMyAvatar(u.avatar); return; } }
        } catch {}
        const res = await fetch(`/api/users/${firebaseUser.uid}`);
        if (res.ok) { const data = await res.json(); if (data.user?.avatar) setMyAvatar(data.user.avatar); }
      });
    });
  }, []);

  useEffect(() => {
    if (page > 1) loadPosts(page);
  }, [page]);

  return (
    <div className="max-w-[470px] mx-auto">
      <UploadBanner />
      {/* Header */}
      <div className="sticky top-0 bg-black border-b border-zinc-800 px-4 py-3 flex items-center z-20">
        <div className="flex-1" />
        <span className="text-2xl tracking-tight" style={{ fontFamily: "var(--font-dancing), cursive", background: "linear-gradient(90deg,#f9ce34,#ee2a7b,#6228d7)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>Aura YC</span>
        <div className="flex-1 flex justify-end">
          <Link href="/notifications" className="text-white relative">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
          </Link>
        </div>
      </div>

      {/* Stories */}
      <StoriesBar key={storiesKey} myAvatar={myAvatar} />

      {/* Reels strip — Facebook style */}
      <ReelsStrip reels={reels} />

      <div>
        {posts.map((post: any) => (
          <PostCard key={`post-${post._id}`} post={post} />
        ))}
      </div>

      {loading && posts.length === 0 && (
        <>{[...Array(3)].map((_, i) => <PostSkeleton key={i} />)}</>
      )}

      {!loading && hasMore && posts.length > 0 && (
        <button onClick={() => setPage((p) => p + 1)} className="w-full py-4 text-zinc-400 hover:text-white text-sm">
          Load more
        </button>
      )}

      {!loading && posts.length === 0 && (
        <div className="text-center py-20 text-zinc-500">
          <p className="text-4xl mb-3">📸</p>
          <p>No posts yet</p>
          <Link href="/create" className="text-blue-400 text-sm mt-2 block">Create the first post</Link>
        </div>
      )}
    </div>
  );
}
