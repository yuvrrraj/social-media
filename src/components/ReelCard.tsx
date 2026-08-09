"use client";
import { useRef, useState } from "react";
import ShareSheet from "@/components/ShareSheet";

export default function ReelCard({ reel }: { reel: any }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  const [showShare, setShowShare] = useState(false);

  function togglePlay() {
    if (!videoRef.current) return;
    playing ? videoRef.current.pause() : videoRef.current.play();
    setPlaying(!playing);
  }

  return (
    <div className="relative h-screen w-full bg-black snap-start" onClick={togglePlay}>
      <video
        ref={videoRef}
        src={reel.videoUrl}
        poster={reel.thumbnailUrl}
        loop
        playsInline
        muted={!!reel.muteOriginalAudio}
        className="w-full h-full object-cover"
      />
      <div className="absolute bottom-10 left-4 text-white space-y-1">
        <p className="font-semibold">@{reel.user?.username}</p>
        <p className="text-sm text-zinc-300">{reel.caption}</p>
      </div>
      <div className="absolute right-4 bottom-20 flex flex-col items-center gap-6 text-white">
        <span>❤️ {reel.likes}</span>
        <span>💬</span>
        <button onClick={(e) => { e.stopPropagation(); setShowShare(true); }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" /></svg>
        </button>
      </div>

      {showShare && (
        <ShareSheet
          url={`${typeof window !== "undefined" ? window.location.origin : ""}/reels/${reel._id}`}
          title={reel.caption || "Check out this reel"}
          onClose={() => setShowShare(false)}
        />
      )}
    </div>
  );
}
