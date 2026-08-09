"use client";
import { useEffect, useState, useRef } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { auth } from "@/lib/firebase";
import { DEFAULT_AVATAR } from "@/lib/constants";

export default function StoriesBar({ myAvatar }: { myAvatar?: string }) {
  const [groups, setGroups] = useState<any[]>([]);
  const [viewerIdx, setViewerIdx] = useState<number | null>(null);
  const [myFirebaseUid, setMyFirebaseUid] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    auth.onAuthStateChanged((u) => setMyFirebaseUid(u?.uid || null));
  }, []);

  useEffect(() => {
    fetch("/api/stories")
      .then((r) => r.ok ? r.json() : { groups: [] })
      .then((d) => setGroups(d.groups || []))
      .catch(() => {});
  }, []);

  const myGroupIdx = myFirebaseUid
    ? groups.findIndex((g) => g.user?.firebaseUid === myFirebaseUid)
    : -1;

  function handleMyStory() {
    if (myGroupIdx !== -1) setViewerIdx(myGroupIdx);
    else router.push("/create");
  }

  return (
    <>
      <div className="flex gap-4 px-4 py-3 overflow-x-auto border-b border-zinc-800" style={{ scrollbarWidth: "none" }}>
        {/* Add story */}
        <button onClick={handleMyStory} className="flex flex-col items-center gap-1 shrink-0">
          <div className={`w-14 h-14 rounded-full relative overflow-hidden ${
            myGroupIdx !== -1
              ? "p-0.5 bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-600"
              : "bg-zinc-800 border-2 border-dashed border-zinc-600"
          }`}>
            <div className="w-full h-full rounded-full overflow-hidden border-2 border-black flex items-center justify-center bg-zinc-800">
              {myAvatar
                ? <Image src={myAvatar} alt="you" width={56} height={56} className="w-full h-full object-cover rounded-full" />
                : <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#71717a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
              }
            </div>
            {myGroupIdx === -1 && (
              <div className="absolute -bottom-0.5 -right-0.5 w-5 h-5 bg-blue-600 rounded-full flex items-center justify-center border-2 border-black">
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
              </div>
            )}
          </div>
          <span className="text-xs text-zinc-400 truncate w-14 text-center">Your Story</span>
        </button>

        {groups.map((group, gi) => {
          if (myFirebaseUid && group.user?.firebaseUid === myFirebaseUid) return null;
          return (
            <button key={group.user?._id || gi} onClick={() => setViewerIdx(gi)} className="flex flex-col items-center gap-1 shrink-0">
              <div className="w-14 h-14 rounded-full p-0.5 bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-600">
                <div className="w-full h-full rounded-full overflow-hidden border-2 border-black">
                  <Image src={group.user?.avatar || DEFAULT_AVATAR} alt={group.user?.username} width={56} height={56} className="w-full h-full object-cover" />
                </div>
              </div>
              <span className="text-xs text-zinc-300 truncate w-14 text-center">{group.user?.username}</span>
            </button>
          );
        })}
      </div>

      {viewerIdx !== null && (
        <StoryViewer
          groups={groups}
          initialGroupIdx={viewerIdx}
          onClose={() => setViewerIdx(null)}
        />
      )}
    </>
  );
}

function StoryViewer({ groups, initialGroupIdx, onClose }: {
  groups: any[];
  initialGroupIdx: number;
  onClose: () => void;
}) {
  const [groupIdx, setGroupIdx] = useState(initialGroupIdx);
  const [storyIdx, setStoryIdx] = useState(0);
  const [progress, setProgress] = useState(0);
  const [muted, setMuted] = useState(false);
  const [liked, setLiked] = useState(false);
  const [message, setMessage] = useState("");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [musicLoaded, setMusicLoaded] = useState(false);
  const [musicKey, setMusicKey] = useState(0);

  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const group = groups[groupIdx];
  const story = group?.stories[storyIdx];
  const isSpotify = story?.music?.source === "spotify" || (!story?.music?.videoId && story?.music?.previewUrl);

  // duration: music clip length > storyDuration > default
  const duration = story
    ? story.music?.videoId
      ? ((story.music.endTime ?? 30) - (story.music.startTime ?? 0)) * 1000
      : story.music?.previewUrl
        ? ((story.music.endTime ?? 30) - (story.music.startTime ?? 0)) * 1000
        : (story.storyDuration ?? (story.mediaType === "video" ? 15 : 10)) * 1000
    : 10000;

  function goNext() {
    if (storyIdx < group.stories.length - 1) {
      setStoryIdx((i) => i + 1);
    } else if (groupIdx < groups.length - 1) {
      setGroupIdx((i) => i + 1);
      setStoryIdx(0);
    } else {
      onClose();
    }
  }

  function goPrev() {
    if (storyIdx > 0) {
      setStoryIdx((i) => i - 1);
    } else if (groupIdx > 0) {
      setGroupIdx((i) => i - 1);
      setStoryIdx(groups[groupIdx - 1].stories.length - 1);
    }
  }

  // sync video mute with muted state
  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = muted;
  }, [muted]);

  // reset + start timer + music on each story change
  useEffect(() => {
    if (!story) return;
    setProgress(0);
    setMuted(false);
    setLiked(false);
    setMessage("");
    setMusicLoaded(false);

    // stop previous audio
    if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
    if (intervalRef.current) clearInterval(intervalRef.current);

    const startTs = Date.now();
    intervalRef.current = setInterval(() => {
      const pct = Math.min(((Date.now() - startTs) / duration) * 100, 100);
      setProgress(pct);
      if (pct >= 100) { clearInterval(intervalRef.current!); goNext(); }
    }, 50);

    // start music — unmuted by default like Instagram
    if (story.music) {
      if (isSpotify && story.music.previewUrl) {
        const audio = new Audio(story.music.previewUrl);
        audio.muted = false;
        const startSec = story.music.startTime ?? 0;
        if (startSec > 0) audio.currentTime = startSec;
        audio.play().catch(() => {});
        audioRef.current = audio;
        setMusicLoaded(true);
      } else if (story.music.videoId) {
        setTimeout(() => { setMusicKey((k) => k + 1); setMusicLoaded(true); }, 150);
      }
    }

    // mark viewed
    const uid = auth.currentUser?.uid;
    if (uid && story._id) {
      fetch(`/api/stories/${story._id}/view`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uid }),
      }).catch(() => {});
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
    };
  }, [groupIdx, storyIdx]); // eslint-disable-line

  function toggleMute(e: React.MouseEvent) {
    e.stopPropagation();
    const next = !muted;
    setMuted(next);
    if (isSpotify) {
      if (audioRef.current) audioRef.current.muted = next;
    } else {
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: "command", func: next ? "mute" : "unMute", args: [] }), "*"
      );
    }
  }

  function handleTap(e: React.MouseEvent) {
    const x = e.clientX;
    const third = window.innerWidth / 3;
    if (x < third) goPrev(); else goNext();
  }

  if (!story) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black flex items-center justify-center" onClick={handleTap}>
      {/* Story card — Instagram-style 9:16 centered */}
      <div className="relative w-full h-full max-w-sm mx-auto" style={{ maxHeight: "100dvh" }}>

        {/* Media — actual size with contain */}
        {story.mediaType === "video" ? (
          <video
            key={story._id}
            ref={videoRef}
            src={story.mediaUrl}
            className="absolute inset-0 w-full h-full object-contain"
            autoPlay
            playsInline
            loop
          />
        ) : (
          <Image src={story.mediaUrl} alt="" fill className="object-contain" />
        )}

        {/* Gradient overlays */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/40 pointer-events-none" />

        {/* Progress bars */}
        <div className="absolute top-0 left-0 right-0 flex gap-1 px-3 pt-3 pb-1 z-10">
          {group.stories.map((_: any, i: number) => (
            <div key={i} className="flex-1 h-0.5 bg-white/30 rounded-full overflow-hidden">
              <div
                className="h-full bg-white rounded-full"
                style={{
                  width: i < storyIdx ? "100%" : i === storyIdx ? `${progress}%` : "0%",
                  transition: "none",
                }}
              />
            </div>
          ))}
        </div>

        {/* Header */}
        <div className="absolute top-6 left-0 right-0 flex items-center gap-2 px-3 z-10" onClick={(e) => e.stopPropagation()}>
          <Image src={group.user?.avatar || DEFAULT_AVATAR} alt="" width={32} height={32} className="rounded-full w-8 h-8 object-cover border border-white/30" />
          <span className="text-sm font-semibold text-white drop-shadow">{group.user?.username}</span>
          <span className="text-xs text-white/60 ml-1">{timeAgo(story.createdAt)}</span>
          <button onClick={onClose} className="ml-auto text-white p-1">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Music badge */}
        {story.music?.title && (
          <button
            className="absolute top-16 left-3 flex items-center gap-1.5 bg-black/50 backdrop-blur-sm rounded-full px-2.5 py-1 z-10"
            onClick={toggleMute}
          >
            {muted ? (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={isSpotify ? "#1DB954" : "#a78bfa"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <line x1="23" y1="9" x2="17" y2="15" /><line x1="17" y1="9" x2="23" y2="15" />
              </svg>
            ) : isSpotify ? (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="#1DB954"><path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" /></svg>
            ) : (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#a78bfa" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" />
              </svg>
            )}
            <span className={`text-xs font-medium max-w-[160px] truncate ${isSpotify ? "text-green-400" : "text-purple-300"}`}>
              {story.music.title}{story.music.artist ? ` · ${story.music.artist}` : ""}
            </span>
          </button>
        )}

        {/* Caption */}
        {story.caption && (
          <div className="absolute bottom-20 left-0 right-0 text-center px-6 z-10">
            <p className="text-white text-sm font-medium drop-shadow-lg bg-black/40 rounded-xl px-3 py-2 inline-block">
              {story.caption}
            </p>
          </div>
        )}

        {/* Bottom bar — message + like + share */}
        <div
          className="absolute bottom-4 left-0 right-0 flex items-center gap-2 px-3 z-30"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex-1 flex items-center bg-transparent border border-white/40 rounded-full px-4 py-2">
            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={`Reply to ${group.user?.username}...`}
              className="flex-1 bg-transparent text-white text-sm placeholder-white/50 outline-none"
            />
            {message.trim() && (
              <button
                onClick={() => setMessage("")}
                className="ml-2 text-white/70 text-xs"
              >
                Send
              </button>
            )}
          </div>
          {/* Like */}
          <button onClick={() => setLiked((l) => !l)} className="p-1">
            <svg width="26" height="26" viewBox="0 0 24 24" fill={liked ? "#ef4444" : "none"} stroke={liked ? "#ef4444" : "white"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
          </button>
          {/* Share */}
          <button
            onClick={() => {
              if (navigator.share) {
                navigator.share({ url: window.location.href }).catch(() => {});
              } else {
                navigator.clipboard.writeText(window.location.href).catch(() => {});
              }
            }}
            className="p-1"
          >
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="22" y1="2" x2="11" y2="13" />
              <polygon points="22 2 15 22 11 13 2 9 22 2" />
            </svg>
          </button>
        </div>

        {/* Left / right tap zones (invisible) */}
        <div className="absolute inset-y-0 left-0 w-1/3 z-20" onClick={(e) => { e.stopPropagation(); goPrev(); }} />
        <div className="absolute inset-y-0 right-0 w-1/3 z-20" onClick={(e) => { e.stopPropagation(); goNext(); }} />
      </div>

      {/* YouTube iframe */}
      {musicLoaded && !isSpotify && story.music?.videoId && (
        <iframe
          key={musicKey}
          ref={iframeRef}
          className="hidden"
          src={`https://www.youtube.com/embed/${story.music.videoId}?autoplay=1&controls=0&start=${story.music.startTime ?? 0}&end=${story.music.endTime ?? 30}&mute=0&enablejsapi=1`}
          allow="autoplay; encrypted-media"
          sandbox="allow-scripts allow-same-origin"
        />
      )}
    </div>
  );
}

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const h = Math.floor(diff / 3600000);
  if (h < 1) return `${Math.floor(diff / 60000)}m`;
  return `${h}h`;
}
