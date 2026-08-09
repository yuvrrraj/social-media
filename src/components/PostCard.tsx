"use client";
import Image from "next/image";
import Link from "next/link";
import { useState, useRef, useEffect } from "react";
import { DEFAULT_AVATAR } from "@/lib/constants";
import { auth } from "@/lib/firebase";
import ShareSheet from "@/components/ShareSheet";
import MusicPicker, { MusicTrack } from "@/components/MusicPicker";

function InstagramImage({ src, width, height, cropX, cropY, cropW, cropH }: {
  src: string; width?: number; height?: number;
  cropX?: number; cropY?: number; cropW?: number; cropH?: number;
}) {
  const hasCrop = cropW && cropH && width && height;
  if (hasCrop) {
    // render cropped: use the crop region's aspect ratio, position image so crop area fills container
    const cropRatio = cropW! / cropH!;
    // scale factor: container width / cropW (in natural px)
    // We use padding-top trick; image is positioned absolutely
    // objectPosition equivalent via background-image for pixel-perfect crop
    const xPct = (cropX! / (width! - cropW!)) * 100 || 0;
    const yPct = (cropY! / (height! - cropH!)) * 100 || 0;
    return (
      <div className="w-full bg-black overflow-hidden" style={{ aspectRatio: `${cropRatio}` }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt="post"
          style={{
            width: `${(width! / cropW!) * 100}%`,
            height: `${(height! / cropH!) * 100}%`,
            marginLeft: `-${(cropX! / cropW!) * 100}%`,
            marginTop: `-${(cropY! / cropH!) * 100}%`,
            display: "block",
            maxWidth: "none",
          }}
          onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
        />
      </div>
    );
  }
  const raw = width && height ? width / height : null;
  const ratio = raw ? Math.min(Math.max(raw, 0.8), 1.91) : 4 / 5;
  return (
    <div className="w-full bg-black" style={{ aspectRatio: `${ratio}` }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt="post"
        className="w-full h-full object-contain block"
        onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
      />
    </div>
  );
}

function VideoWithDuration({ src }: { src: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState<string | null>(null);

  function fmt(s: number) {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, "0")}`;
  }

  function toggle() {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) { v.play().catch(() => {}); setPlaying(true); }
    else { v.pause(); setPlaying(false); }
  }

  return (
    <div className="relative w-full bg-black cursor-pointer" style={{ aspectRatio: "16/9" }} onClick={toggle}>
      <video
        ref={videoRef}
        src={src}
        className="w-full h-full object-contain"
        preload="metadata"
        playsInline
        onLoadedMetadata={() => { if (videoRef.current) setDuration(fmt(videoRef.current.duration)); }}
        onEnded={() => setPlaying(false)}
      />
      {/* Cover overlay — shown when paused */}
      {!playing && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/30">
          <div className="w-14 h-14 rounded-full bg-black/60 flex items-center justify-center">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="white"><polygon points="5 3 19 12 5 21 5 3" /></svg>
          </div>
        </div>
      )}
      {duration && (
        <span className="absolute bottom-2 right-2 bg-black/60 text-white text-xs font-semibold px-1.5 py-0.5 rounded pointer-events-none">
          {duration}
        </span>
      )}
    </div>
  );
}

function MediaCarousel({ items, onDoubleTap }: { items: any[]; onDoubleTap: () => void }) {
  const [idx, setIdx] = useState(0);
  const startX = useRef<number | null>(null);
  const startY = useRef<number | null>(null);

  function go(next: number) {
    if (next < 0 || next >= items.length) return;
    setIdx(next);
  }

  function onTouchStart(e: React.TouchEvent) {
    startX.current = e.touches[0].clientX;
    startY.current = e.touches[0].clientY;
  }
  function onTouchEnd(e: React.TouchEvent) {
    if (startX.current === null || startY.current === null) return;
    const dx = e.changedTouches[0].clientX - startX.current;
    const dy = e.changedTouches[0].clientY - startY.current;
    // only swipe if horizontal movement dominates
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 30) {
      if (dx < 0) go(idx + 1);
      else go(idx - 1);
    }
    startX.current = null;
    startY.current = null;
  }

  return (
    <div className="relative overflow-hidden select-none" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onClick={onDoubleTap}>
      {/* Sliding track */}
      <div
        style={{ display: "flex", transform: `translateX(-${idx * 100}%)`, transition: "transform 0.3s ease" }}
      >
        {items.map((it, i) => (
          <div key={i} style={{ minWidth: "100%" }}>
            {it.type === "video"
              ? <VideoWithDuration src={it.url} />
              : <InstagramImage src={it.url} width={it.width} height={it.height} cropX={it.cropX} cropY={it.cropY} cropW={it.cropW} cropH={it.cropH} />}
          </div>
        ))}
      </div>

      {/* Left arrow */}
      {idx > 0 && (
        <button type="button" onClick={(e) => { e.stopPropagation(); go(idx - 1); }}
          className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/60 rounded-full w-7 h-7 flex items-center justify-center text-white text-lg z-10">
          ‹
        </button>
      )}
      {/* Right arrow */}
      {idx < items.length - 1 && (
        <button type="button" onClick={(e) => { e.stopPropagation(); go(idx + 1); }}
          className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/60 rounded-full w-7 h-7 flex items-center justify-center text-white text-lg z-10">
          ›
        </button>
      )}

      {/* Count badge only — no dots */}
      <div className="absolute top-2 right-2 bg-black/60 text-white text-xs px-2 py-0.5 rounded-full z-10 font-medium">
        {idx + 1}/{items.length}
      </div>
    </div>
  );
}

export default function PostCard({ post }: { post: any }) {
  const [likes, setLikes] = useState(post.likedBy?.length ?? post.likesCount ?? 0);
  const [liked, setLiked] = useState(false);
  const [likeLoading, setLikeLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<any[]>(post.comments || []);
  const [commentText, setCommentText] = useState("");
  const [uid, setUid] = useState<string | null>(null);
  const [currentUsername, setCurrentUsername] = useState<string | null>(null);
  const [currentAvatar, setCurrentAvatar] = useState<string | null>(null);
  const [showShare, setShowShare] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [editCaption, setEditCaption] = useState(post.caption || "");
  const [editMusic, setEditMusic] = useState<MusicTrack | null>(post.music?.videoId ? post.music : null);
  const [editSaving, setEditSaving] = useState(false);
  const [currentCaption, setCurrentCaption] = useState(post.caption || "");
  const [deleted, setDeleted] = useState(false);
  const [archived, setArchived] = useState(false);
  const isOwner = uid && post.user?.firebaseUid === uid;
  const lastTap = useRef(0);

  useEffect(() => {
    import("@/lib/firebase").then(({ auth }) => {
      auth.onAuthStateChanged(async (u) => {
        setUid(u?.uid || null);
        if (!u) return;
        try {
          const cached = sessionStorage.getItem("profile_user");
          if (cached) {
            const cu = JSON.parse(cached);
            if (cu?.username) { setCurrentUsername(cu.username); setCurrentAvatar(cu.avatar || null); return; }
          }
        } catch {}
        // fallback: fetch from API
        const res = await fetch(`/api/users/${u.uid}`);
        if (res.ok) {
          const data = await res.json();
          if (data.user?.username) { setCurrentUsername(data.user.username); setCurrentAvatar(data.user.avatar || null); }
        }
      });
    });
  }, []);

  // check liked state once uid is known
  useEffect(() => {
    if (!uid) return;
    fetch(`/api/posts/${post._id}/like?uid=${uid}`)
      .then((r) => r.ok ? r.json() : null)
      .then((d) => {
        if (d?.liked !== undefined) setLiked(d.liked);
        if (d?.likes !== undefined) setLikes(d.likes);
      })
      .catch(() => {});
  }, [uid]); // eslint-disable-line

  async function handleLike() {
    if (likeLoading || !uid) return;
    setLikeLoading(true);
    // optimistic
    const wasLiked = liked;
    setLiked(!wasLiked);
    setLikes((l: number) => wasLiked ? l - 1 : l + 1);
    try {
      const res = await fetch(`/api/posts/${post._id}/like`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uid }),
      });
      if (res.ok) {
        const data = await res.json();
        setLiked(data.liked);
        setLikes(data.likes);
      } else {
        // revert on error
        setLiked(wasLiked);
        setLikes((l: number) => wasLiked ? l + 1 : l - 1);
      }
    } catch {
      setLiked(wasLiked);
      setLikes((l: number) => wasLiked ? l + 1 : l - 1);
    } finally {
      setLikeLoading(false);
    }
  }

  function handleDoubleTap() {
    const now = Date.now();
    if (now - lastTap.current < 300) handleLike();
    lastTap.current = now;
  }

  async function handleComment(e: React.FormEvent) {
    e.preventDefault();
    if (!commentText.trim()) return;
    const optimistic = { username: currentUsername || uid?.slice(0, 8) || "you", avatar: currentAvatar, text: commentText, createdAt: new Date().toISOString() };
    setComments((c) => [...c, optimistic]);
    const text = commentText;
    setCommentText("");
    const res = await fetch(`/api/posts/${post._id}/comment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, uid }),
    });
    if (res.ok) {
      const data = await res.json();
      setComments((c) => [...c.slice(0, -1), data.comment]);
    }
  }

  async function handleDelete() {
    setShowMenu(false);
    if (!confirm("Delete this post?")) return;
    await fetch(`/api/posts/${post._id}`, { method: "DELETE" });
    setDeleted(true);
  }

  async function handleArchive() {
    setShowMenu(false);
    await fetch(`/api/posts/${post._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isArchived: true }),
    });
    setArchived(true);
  }

  async function handleSaveEdit() {
    setEditSaving(true);
    const res = await fetch(`/api/posts/${post._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ caption: editCaption, music: editMusic || null }),
    });
    if (res.ok) {
      setCurrentCaption(editCaption);
      setShowEdit(false);
    }
    setEditSaving(false);
  }

  // sync mute state globally like Instagram
  const [muted, setMuted] = useState(() => {
    if (typeof window !== "undefined") {
      return (window as any).__postMuted !== false;
    }
    return true;
  });
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const mediaUrl = post.mediaUrl || "";
  const isVideo = post.mediaType === "video";
  const music = (post.music?.videoId || post.music?.trackId) ? post.music : null;
  const isSpotify = music?.source === "spotify" || (!music?.videoId && music?.previewUrl);
  const [musicLoaded, setMusicLoaded] = useState(false);
  const clipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function sendYTCmd(func: string, args: any[] = []) {
    iframeRef.current?.contentWindow?.postMessage(
      JSON.stringify({ event: "command", func, args }), "*"
    );
  }

  function startClipTimer() {
    if (clipTimerRef.current) clearTimeout(clipTimerRef.current);
    if (!music) return;
    const clipLen = ((music.endTime ?? 30) - (music.startTime ?? 0)) * 1000;
    clipTimerRef.current = setTimeout(() => {
      // loop back to startTime
      if (isSpotify && audioRef.current) {
        audioRef.current.currentTime = music.startTime ?? 0;
        audioRef.current.play().catch(() => {});
      } else {
        sendYTCmd("seekTo", [music.startTime ?? 0, true]);
      }
      startClipTimer();
    }, clipLen);
  }

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    (window as any).__postMuted = next;
    window.dispatchEvent(new CustomEvent("post_mute_change", { detail: next }));
    if (isSpotify) {
      if (audioRef.current) audioRef.current.muted = next;
    } else {
      sendYTCmd(next ? "mute" : "unMute");
    }
  }

  // listen for global mute changes from other posts
  useEffect(() => {
    function onMuteChange(e: Event) {
      const next = (e as CustomEvent).detail as boolean;
      setMuted(next);
      if (isSpotify) {
        if (audioRef.current) audioRef.current.muted = next;
      } else {
        sendYTCmd(next ? "mute" : "unMute");
      }
    }
    window.addEventListener("post_mute_change", onMuteChange);
    return () => window.removeEventListener("post_mute_change", onMuteChange);
  }, [isSpotify]); // eslint-disable-line

  // auto-start when post enters view, pause/resume without restart
  useEffect(() => {
    if (!music) return;
    const el = cardRef.current;
    if (!el) return;
    const postId = post._id?.toString();
    let playDebounce: ReturnType<typeof setTimeout> | null = null;

    function stopMusic() {
      if (clipTimerRef.current) clearTimeout(clipTimerRef.current);
      if (isSpotify && audioRef.current) {
        audioRef.current.pause();
      } else {
        sendYTCmd("pauseVideo");
      }
    }

    function onStopOthers(e: Event) {
      if ((e as CustomEvent).detail !== postId) {
        if (playDebounce) { clearTimeout(playDebounce); playDebounce = null; }
        stopMusic();
      }
    }
    window.addEventListener("post_music_play", onStopOthers);

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          // debounce so only the post that stays visible longest wins
          if (playDebounce) clearTimeout(playDebounce);
          playDebounce = setTimeout(() => {
            window.dispatchEvent(new CustomEvent("post_music_play", { detail: postId }));
            const globalMuted = (window as any).__postMuted !== false;
            setMuted(globalMuted);
            if (!musicLoaded) setMusicLoaded(true);
            if (isSpotify && music.previewUrl) {
              if (!audioRef.current) {
                const audio = new Audio(music.previewUrl);
                audio.muted = globalMuted;
                audioRef.current = audio;
              }
              audioRef.current.muted = globalMuted;
              audioRef.current.play().catch(() => {});
            } else {
              setTimeout(() => sendYTCmd("playVideo"), 300);
            }
            startClipTimer();
          }, 400);
        } else {
          if (playDebounce) { clearTimeout(playDebounce); playDebounce = null; }
          stopMusic();
        }
      },
      { threshold: 0.6 }
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      window.removeEventListener("post_music_play", onStopOthers);
      if (playDebounce) clearTimeout(playDebounce);
      if (clipTimerRef.current) clearTimeout(clipTimerRef.current);
      if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
    };
  }, [music]); // eslint-disable-line

  if (deleted || archived) return null;

  return (
    <div ref={cardRef} className="bg-black border-b border-zinc-800">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2.5">
        <Link href={`/profile/${post.user?.username}`} className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full ring-2 ring-pink-500 ring-offset-1 ring-offset-black overflow-hidden shrink-0">
            <Image
              src={post.user?.avatar || DEFAULT_AVATAR}
              alt={post.user?.username || "user"}
              width={32}
              height={32}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <span className="font-semibold text-sm text-white block">{post.user?.username}</span>
            {music && (
              <div className="flex items-center gap-1 mt-0.5">
                {isSpotify ? (
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="#1DB954"><path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" /></svg>
                ) : (
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#a78bfa" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" />
                  </svg>
                )}
                <span className={`text-xs truncate max-w-[140px] ${isSpotify ? "text-green-400" : "text-purple-400"}`}>{music.title}</span>
              </div>
            )}
          </div>
        </Link>
        <div className="flex items-center gap-2 shrink-0">
          {music && (
            <button
              type="button"
              onClick={toggleMute}
              className="w-7 h-7 rounded-full bg-zinc-800 flex items-center justify-center"
            >
              {muted ? (
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <line x1="23" y1="9" x2="17" y2="15" /><line x1="17" y1="9" x2="23" y2="15" />
                </svg>
              ) : (
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14" /><path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                </svg>
              )}
            </button>
          )}
          <button onClick={() => setShowMenu(true)} className="text-white px-1">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="12" cy="19" r="1.5" /></svg>
          </button>
        </div>
      </div>

      {/* YouTube iframe or Spotify audio — loaded once, mute toggled without restart */}
      {/* YouTube iframe — always mounted once loaded, never destroyed so position is preserved */}
      {music && !isSpotify && (
        <iframe
          ref={iframeRef}
          className="hidden"
          style={{ display: "none" }}
          src={musicLoaded ? `https://www.youtube.com/embed/${music.videoId}?autoplay=1&controls=0&start=${music.startTime ?? 0}&mute=${muted ? 1 : 0}&enablejsapi=1` : undefined}
          allow="autoplay; encrypted-media"
          sandbox="allow-scripts allow-same-origin"
        />
      )}

      {/* Media — carousel if multiple items, single otherwise */}
      {(() => {
        const items: any[] = (post.mediaItems && post.mediaItems.length > 1)
          ? post.mediaItems
          : mediaUrl ? [{ url: mediaUrl, type: post.mediaType || "image", width: post.mediaWidth, height: post.mediaHeight, cropX: post.cropX, cropY: post.cropY, cropW: post.cropW, cropH: post.cropH }]
          : [];
        if (!items.length) return null;
        if (items.length === 1) {
          const it = items[0];
          return (
            <div className="relative" onClick={handleDoubleTap}>
              {it.type === "video" ? <VideoWithDuration src={it.url} /> : <InstagramImage src={it.url} width={it.width} height={it.height} cropX={it.cropX} cropY={it.cropY} cropW={it.cropW} cropH={it.cropH} />}
            </div>
          );
        }
        return <MediaCarousel items={items} onDoubleTap={handleDoubleTap} />;
      })()}

      {/* Actions */}
      <div className="px-3 pt-2.5 pb-1">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-4">
            <button onClick={handleLike} className={`transition-transform active:scale-125 ${liked ? "text-red-500" : "text-white"}`}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill={liked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" /></svg>
            </button>
            <button onClick={() => setShowComments(!showComments)} className="text-white">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>
            </button>
            <button onClick={() => setShowShare(true)} className="text-white">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" /></svg>
            </button>
          </div>
          <button onClick={() => setSaved(!saved)} className={saved ? "text-white" : "text-white"}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" /></svg>
          </button>
        </div>

        {/* Likes */}
        <p className="text-sm font-semibold text-white">{likes.toLocaleString()} likes</p>

        {/* Caption */}
        {currentCaption && (
          <p className="text-sm text-white mt-1">
            <Link href={`/profile/${post.user?.username}`} className="font-semibold mr-1">{post.user?.username}</Link>
            {currentCaption}
          </p>
        )}

        {/* Comments preview */}
        {comments.length > 0 && (
          <button onClick={() => setShowComments(true)} className="text-zinc-500 text-sm mt-1">
            View all {comments.length} comment{comments.length > 1 ? "s" : ""}
          </button>
        )}

        {/* Time */}
        <p className="text-zinc-600 text-xs mt-1.5">
          {post.createdAt ? new Date(post.createdAt).toLocaleDateString("en-US", { month: "long", day: "numeric" }) : ""}
        </p>
      </div>

      {/* Comments bottom sheet */}
      {showComments && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60" onClick={() => setShowComments(false)}>
          <div className="bg-zinc-900 w-full max-w-md rounded-t-2xl flex flex-col max-h-[75vh]" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800 shrink-0">
              <p className="text-sm font-semibold">Comments</p>
              <button onClick={() => setShowComments(false)} className="text-zinc-400 text-xl leading-none">✕</button>
            </div>
            <div className="overflow-y-auto flex-1 px-4 py-3 space-y-3">
              {comments.length === 0 && <p className="text-zinc-500 text-sm text-center py-6">No comments yet. Be the first!</p>}
              {comments.map((c, i) => (
                <div key={i} className="flex items-start gap-2.5">
                  <div className="w-7 h-7 rounded-full bg-zinc-700 shrink-0 overflow-hidden">
                    {c.avatar ? (
                      <Image src={c.avatar} alt={c.username || ""} width={28} height={28} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs font-bold">
                        {c.username?.[0]?.toUpperCase() || "?"}
                      </div>
                    )}
                  </div>
                  <div className="flex-1">
                    <span className="text-xs font-semibold text-white mr-1.5">{c.username || "user"}</span>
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
              {commentText && (
                <button type="submit" className="text-blue-400 text-sm font-semibold">Post</button>
              )}
            </form>
          </div>
        </div>
      )}

      {showShare && (
        <ShareSheet
          url={`${typeof window !== "undefined" ? window.location.origin : ""}/posts/${post._id}`}
          title={post.caption || "Check out this post"}
          onClose={() => setShowShare(false)}
        />
      )}

      {/* Three-dot menu */}
      {showMenu && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60" onClick={() => setShowMenu(false)}>
          <div className="bg-zinc-900 w-full max-w-md rounded-t-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-center pt-3 pb-1"><div className="w-10 h-1 bg-zinc-700 rounded-full" /></div>
            {isOwner && (
              <>
                <button onClick={() => { setShowMenu(false); setEditCaption(currentCaption); setEditMusic(post.music?.videoId ? post.music : null); setShowEdit(true); }}
                  className="w-full flex items-center gap-3 px-5 py-4 hover:bg-zinc-800 text-white text-sm font-medium">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
                  Edit
                </button>
                <button onClick={handleArchive}
                  className="w-full flex items-center gap-3 px-5 py-4 hover:bg-zinc-800 text-white text-sm font-medium">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="21 8 21 21 3 21 3 8" /><rect x="1" y="3" width="22" height="5" /><line x1="10" y1="12" x2="14" y2="12" /></svg>
                  Archive
                </button>
                <button onClick={handleDelete}
                  className="w-full flex items-center gap-3 px-5 py-4 hover:bg-zinc-800 text-red-400 text-sm font-medium">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v6M14 11v6" /><path d="M9 6V4h6v2" /></svg>
                  Delete
                </button>
              </>
            )}
            {!isOwner && (
              <p className="text-center text-zinc-500 text-sm py-6">No actions available</p>
            )}
            <button onClick={() => setShowMenu(false)} className="w-full py-4 text-zinc-400 text-sm border-t border-zinc-800">Cancel</button>
          </div>
        </div>
      )}

      {/* Edit sheet */}
      {showEdit && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60" onClick={() => setShowEdit(false)}>
          <div className="bg-zinc-900 w-full max-w-md rounded-t-2xl flex flex-col max-h-[85vh]" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800 shrink-0">
              <button onClick={() => setShowEdit(false)} className="text-zinc-400 text-sm">Cancel</button>
              <p className="text-sm font-semibold text-white">Edit Post</p>
              <button onClick={handleSaveEdit} disabled={editSaving}
                className="text-blue-400 text-sm font-semibold disabled:opacity-40">
                {editSaving ? "Saving..." : "Save"}
              </button>
            </div>
            <div className="overflow-y-auto flex-1 px-4 py-4 space-y-4">
              <div>
                <p className="text-xs text-zinc-400 mb-1.5 font-medium">Caption</p>
                <textarea
                  value={editCaption}
                  onChange={(e) => setEditCaption(e.target.value)}
                  rows={4}
                  placeholder="Write a caption..."
                  className="w-full bg-zinc-800 rounded-xl px-4 py-3 text-sm text-white placeholder-zinc-500 focus:outline-none resize-none border border-zinc-700 focus:border-zinc-500"
                />
              </div>
              <div>
                <p className="text-xs text-zinc-400 mb-1.5 font-medium">Music</p>
                <MusicPicker selected={editMusic} onSelect={setEditMusic} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
