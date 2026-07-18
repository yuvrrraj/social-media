"use client";
import { useEffect, useState, useRef } from "react";

export default function ReelsPage() {
  const [reels, setReels] = useState<any[]>([]);

  useEffect(() => {
    fetch("/api/posts?limit=10")
      .then((r) => r.json())
      .then((d) => setReels(d.posts?.filter((p: any) => p.video) || []));
  }, []);

  return (
    <div className="h-screen overflow-y-scroll snap-y snap-mandatory">
      {reels.length === 0 ? (
        <div className="flex items-center justify-center h-screen text-zinc-500">
          <div className="text-center">
            <p className="text-5xl mb-4">🎬</p>
            <p>No reels yet</p>
          </div>
        </div>
      ) : (
        reels.map((reel) => <ReelItem key={reel._id} reel={reel} />)
      )}
    </div>
  );
}

function ReelItem({ reel }: { reel: any }) {
  const videoRef = useRef<HTMLVideoElement>(null);

  return (
    <div className="h-screen snap-start relative flex items-center justify-center bg-black">
      <video
        ref={videoRef}
        src={reel.video}
        className="h-full w-full object-cover"
        loop
        muted
        autoPlay
        playsInline
      />
      <div className="absolute bottom-20 left-4 right-16">
        <p className="font-semibold">{reel.user?.username}</p>
        {reel.caption && <p className="text-sm text-zinc-300 mt-1">{reel.caption}</p>}
      </div>
      <div className="absolute right-4 bottom-24 flex flex-col gap-5 items-center">
        <button className="flex flex-col items-center gap-1">
          <span className="text-2xl">❤️</span>
          <span className="text-xs">{reel.likes}</span>
        </button>
        <button className="flex flex-col items-center gap-1">
          <span className="text-2xl">💬</span>
          <span className="text-xs">0</span>
        </button>
      </div>
    </div>
  );
}
