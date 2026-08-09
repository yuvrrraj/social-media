"use client";
import { useState, useEffect, Suspense, useRef } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { DEFAULT_AVATAR } from "@/lib/constants";

function SpotifyIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="#1DB954">
      <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
    </svg>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="text-center py-20 text-zinc-500">Loading...</div>}>
      <SearchContent />
    </Suspense>
  );
}

function SearchContent() {
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") || "");
  const [results, setResults] = useState<{ posts: any[]; users: any[] }>({ posts: [], users: [] });
  const [explore, setExplore] = useState<any[]>([]);
  const [trending, setTrending] = useState<{ spotify: any[]; youtube: any[] }>({ spotify: [], youtube: [] });
  const [trendingTab, setTrendingTab] = useState<"spotify" | "youtube">("spotify");
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/posts?limit=24").then((r) => r.json()),
      fetch("/api/reels").then((r) => r.json()),
      fetch("/api/music/trending").then((r) => r.json()),
    ]).then(([postsData, reelsData, trendingData]) => {
      const posts = (postsData.posts || []).map((p: any) => ({ ...p, _type: "post" }));
      const reels = (reelsData.reels || []).map((r: any) => ({ ...r, _type: "reel", mediaUrl: r.videoUrl, mediaType: "video" }));
      const mixed: any[] = [];
      let ri = 0;
      posts.forEach((p: any, i: number) => {
        mixed.push(p);
        if ((i + 1) % 2 === 0 && ri < reels.length) mixed.push(reels[ri++]);
      });
      while (ri < reels.length) mixed.push(reels[ri++]);
      setExplore(mixed);
      setTrending({ spotify: trendingData.spotify || [], youtube: trendingData.youtube || [] });
    });
  }, []);

  useEffect(() => {
    if (!q.trim()) return setResults({ posts: [], users: [] });
    const t = setTimeout(async () => {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      setResults(data);
    }, 150);
    return () => clearTimeout(t);
  }, [q]);

  function togglePreview(track: any) {
    if (!track.previewUrl) return;
    if (previewingId === track.trackId) {
      audioRef.current?.pause();
      audioRef.current = null;
      setPreviewingId(null);
      return;
    }
    audioRef.current?.pause();
    const audio = new Audio(track.previewUrl);
    audio.play();
    audio.onended = () => setPreviewingId(null);
    audioRef.current = audio;
    setPreviewingId(track.trackId);
  }

  return (
    <div className="max-w-xl mx-auto">
      <div className="sticky top-0 bg-black pb-3 pt-3 px-4 z-10">
        <input
          type="text"
          placeholder="Search users, captions, hashtags..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="w-full px-4 py-2.5 bg-zinc-900 rounded-xl border border-zinc-700 focus:outline-none focus:border-zinc-500 text-white placeholder-zinc-500"
        />
      </div>

      {/* Results */}
      {q && (
        <div className="px-4">
          {results.users.length > 0 && (
            <div className="mb-6">
              <h2 className="text-zinc-400 text-sm font-semibold mb-3">People</h2>
              <div className="space-y-3">
                {results.users.map((user) => (
                  <Link key={user._id} href={`/profile/${user.username}`} className="flex items-center gap-3">
                    <Image
                      src={user.avatar || DEFAULT_AVATAR}
                      alt={user.username}
                      width={44}
                      height={44}
                      className="rounded-full object-cover w-11 h-11"
                    />
                    <div>
                      <p className="font-semibold text-white">{user.username}</p>
                      {user.name && <p className="text-zinc-400 text-sm">{user.name}</p>}
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {results.posts.length > 0 && (
            <div>
              <h2 className="text-zinc-400 text-sm font-semibold mb-3">Posts</h2>
              <div className="grid grid-cols-3 gap-0.5">
                {results.posts.map((post) =>
                  post.mediaUrl ? (
                    <Link key={post._id} href={`/posts/${post._id}`} className="aspect-square relative block">
                      {post.mediaType === "video" ? (
                        <video src={post.mediaUrl} className="w-full h-full object-cover" />
                      ) : (
                        <Image src={post.mediaUrl} alt="post" fill className="object-cover" />
                      )}
                    </Link>
                  ) : (
                    <Link key={post._id} href={`/posts/${post._id}`} className="aspect-square bg-zinc-900 flex items-center justify-center p-2 block">
                      <p className="text-zinc-400 text-xs line-clamp-3">{post.caption}</p>
                    </Link>
                  )
                )}
              </div>
            </div>
          )}

          {results.posts.length === 0 && results.users.length === 0 && (
            <p className="text-zinc-500 text-center mt-8">No results for "{q}"</p>
          )}
        </div>
      )}

      {/* Trending Audio — shown when no query */}
      {!q && (
        <div className="px-4 pb-4">
          <div className="flex items-center gap-2 mb-3">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18" /><polyline points="17 6 23 6 23 12" /></svg>
            <span className="text-sm font-semibold text-amber-400">Trending Audio</span>
          </div>
          <div className="flex gap-2 mb-3">
            <button onClick={() => setTrendingTab("spotify")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${trendingTab === "spotify" ? "bg-[#1DB954] text-black" : "bg-zinc-800 text-zinc-400"}`}>
              <SpotifyIcon /> Spotify
            </button>
            <button onClick={() => setTrendingTab("youtube")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${trendingTab === "youtube" ? "bg-red-600 text-white" : "bg-zinc-800 text-zinc-400"}`}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" /></svg>
              YouTube
            </button>
          </div>

          {trendingTab === "spotify" && trending.spotify.slice(0, 10).map((track: any) => (
            <div key={track.trackId} className="flex items-center gap-3 py-2.5 border-b border-zinc-800/60">
              {track.albumArt && <Image src={track.albumArt} alt={track.title} width={44} height={44} className="w-11 h-11 rounded-lg object-cover shrink-0" />}
              <div className="flex-1 overflow-hidden">
                <p className="text-sm text-white font-medium truncate">{track.title}</p>
                <p className="text-xs text-zinc-500 truncate">{track.artist}</p>
              </div>
              {track.previewUrl && (
                <button onClick={() => togglePreview(track)}
                  className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center shrink-0">
                  {previewingId === track.trackId
                    ? <svg width="12" height="12" viewBox="0 0 24 24" fill="white"><rect x="6" y="4" width="4" height="16" /><rect x="14" y="4" width="4" height="16" /></svg>
                    : <svg width="12" height="12" viewBox="0 0 24 24" fill="white"><polygon points="5 3 19 12 5 21 5 3" /></svg>}
                </button>
              )}
            </div>
          ))}

          {trendingTab === "youtube" && trending.youtube.slice(0, 10).map((track: any) => (
            <div key={track.videoId} className="flex items-center gap-3 py-2.5 border-b border-zinc-800/60">
              {track.thumbnail && <Image src={track.thumbnail} alt={track.title} width={44} height={44} className="w-11 h-11 rounded-lg object-cover shrink-0" />}
              <div className="flex-1 overflow-hidden">
                <p className="text-sm text-white font-medium truncate">{track.title}</p>
                <p className="text-xs text-zinc-500 truncate">{track.channel}</p>
              </div>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#a78bfa" strokeWidth="2"><polyline points="9 18 15 12 9 6" /></svg>
            </div>
          ))}
        </div>
      )}

      {/* Explore grid when no query */}
      {!q && (
        <>
          <div className="px-4 pb-2">
            <p className="text-sm font-semibold text-zinc-400">Explore</p>
          </div>
        <div className="grid grid-cols-3 gap-0.5 mt-1">
          {explore.map((item) =>
            item.mediaUrl ? (
              <Link
                key={item._id}
                href={item._type === "reel" ? `/reels?id=${item._id}` : `/posts/${item._id}`}
                className="aspect-square relative block"
              >
                {item.mediaType === "video" ? (
                  <>
                    <video src={item.mediaUrl} className="w-full h-full object-cover" preload="metadata" />
                    {item._type === "reel" && (
                      <div className="absolute top-1.5 right-1.5 bg-black/50 rounded-full p-1">
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="white"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                      </div>
                    )}
                  </>
                ) : (
                  <Image src={item.mediaUrl} alt="post" fill className="object-cover" />
                )}
              </Link>
            ) : (
              <Link
                key={item._id}
                href={`/posts/${item._id}`}
                className="aspect-square bg-zinc-900 flex items-center justify-center p-2 block"
              >
                <p className="text-zinc-400 text-xs line-clamp-3 text-center">{item.caption}</p>
              </Link>
            )
          )}
          {explore.length === 0 && (
            <p className="col-span-3 text-zinc-600 text-center py-16 text-sm">Search for people, posts or hashtags</p>
          )}
        </div>
        </>
      )}
    </div>
  );
}
