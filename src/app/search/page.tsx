"use client";
import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";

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
  const [loading, setLoading] = useState(false);

  // Load explore grid on mount
  useEffect(() => {
    fetch("/api/posts?limit=30")
      .then((r) => r.json())
      .then((d) => setExplore(d.posts || []));
  }, []);

  // Search when q changes
  useEffect(() => {
    if (!q.trim()) return setResults({ posts: [], users: [] });
    const t = setTimeout(async () => {
      setLoading(true);
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      setResults(data);
      setLoading(false);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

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

      {loading && <p className="text-zinc-500 text-center mt-8">Searching...</p>}

      {/* Results */}
      {q && !loading && (
        <div className="px-4">
          {results.users.length > 0 && (
            <div className="mb-6">
              <h2 className="text-zinc-400 text-sm font-semibold mb-3">People</h2>
              <div className="space-y-3">
                {results.users.map((user) => (
                  <Link key={user._id} href={`/profile/${user.username}`} className="flex items-center gap-3">
                    <Image
                      src={user.avatar || "/default-avatar.png"}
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
                  post.images?.[0] ? (
                    <div key={post._id} className="aspect-square relative">
                      <Image src={post.images[0]} alt="post" fill className="object-cover" />
                    </div>
                  ) : (
                    <div key={post._id} className="aspect-square bg-zinc-900 flex items-center justify-center p-2">
                      <p className="text-zinc-400 text-xs line-clamp-3">{post.caption}</p>
                    </div>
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

      {/* Explore grid when no query */}
      {!q && (
        <div className="grid grid-cols-3 gap-0.5 mt-1">
          {explore.map((post) =>
            post.images?.[0] ? (
              <div key={post._id} className="aspect-square relative">
                <Image src={post.images[0]} alt="post" fill className="object-cover" />
              </div>
            ) : (
              <div key={post._id} className="aspect-square bg-zinc-900 flex items-center justify-center p-2">
                <p className="text-zinc-400 text-xs line-clamp-3 text-center">{post.caption}</p>
              </div>
            )
          )}
          {explore.length === 0 && (
            <p className="col-span-3 text-zinc-600 text-center py-16 text-sm">Search for people, posts or hashtags</p>
          )}
        </div>
      )}
    </div>
  );
}
