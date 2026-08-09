'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { DEFAULT_AVATAR } from '@/lib/constants';

interface SharedContentPreviewProps {
  url: string;
}

export default function SharedContentPreview({ url }: SharedContentPreviewProps) {
  const [preview, setPreview] = useState<any>(null);

  useEffect(() => {
    const postMatch = url.match(/\/posts\/([a-f0-9]{24})/);
    const reelMatch = url.match(/\/reels\/([a-f0-9]{24})/);
    const id = postMatch?.[1] || reelMatch?.[1];
    const type = postMatch ? "posts" : reelMatch ? "reels" : null;
    if (!id || !type) return;
    
    fetch(`/api/${type}/${id}`)
      .then((r) => r.ok ? r.json() : null)
      .then((d) => { 
        const item = d?.post || d?.reel; 
        if (item) setPreview({ ...item, type }); 
      });
  }, [url]);

  const postMatch = url.match(/\/posts\/([a-f0-9]{24})/);
  const reelMatch = url.match(/\/reels\/([a-f0-9]{24})/);
  if (!postMatch && !reelMatch) return <span className="text-sm">{url}</span>;

  if (!preview) {
    return (
      <div className="w-48 rounded-xl overflow-hidden border border-zinc-700 bg-zinc-800 animate-pulse">
        <div className="w-full h-32 bg-zinc-700" />
        <div className="p-2"><div className="h-3 bg-zinc-700 rounded w-3/4" /></div>
      </div>
    );
  }

  const thumb = preview.mediaUrl || preview.thumbnailUrl;
  const caption = preview.caption || "";
  const username = preview.user?.username || "";
  const href = preview.type === "posts" ? `/posts/${preview._id}` : `/reels/${preview._id}`;

  return (
    <Link href={href} className="block w-48 rounded-xl overflow-hidden border border-zinc-700 bg-zinc-900 hover:border-zinc-500 transition-colors">
      {thumb && (
        <div className="relative w-full h-32">
          <Image src={thumb} alt={caption} fill className="object-cover" />
          {preview.type === "reels" && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/30">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="white"><polygon points="5 3 19 12 5 21 5 3" /></svg>
            </div>
          )}
        </div>
      )}
      <div className="px-2 py-1.5">
        {username && <p className="text-xs text-zinc-400">@{username}</p>}
        {caption && <p className="text-xs text-white truncate">{caption}</p>}
        <p className="text-xs text-blue-400 mt-0.5">{preview.type === "posts" ? "View Post" : "View Reel"} →</p>
      </div>
    </Link>
  );
}