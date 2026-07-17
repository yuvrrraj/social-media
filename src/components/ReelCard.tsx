"use client";
import { useRef, useState } from "react";

export default function ReelCard({ reel }: { reel: any }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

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
        className="w-full h-full object-cover"
      />
      <div className="absolute bottom-10 left-4 text-white space-y-1">
        <p className="font-semibold">@{reel.user?.username}</p>
        <p className="text-sm text-zinc-300">{reel.caption}</p>
      </div>
      <div className="absolute right-4 bottom-20 flex flex-col items-center gap-6 text-white">
        <span>❤️ {reel.likes}</span>
        <span>💬</span>
        <span>↗️</span>
      </div>
    </div>
  );
}
