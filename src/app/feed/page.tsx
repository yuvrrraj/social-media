"use client";
import { useEffect, useState, useRef } from "react";
import PostCard from "@/components/PostCard";
import StoriesBar from "@/components/StoriesBar";
import Link from "next/link";
import Image from "next/image";

export default function FeedPage() {
  const [posts, setPosts] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQ, setSearchQ] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/posts?page=${page}&limit=10`)
      .then((r) => r.json())
      .then((data) => {
        const newPosts = data.posts || [];
        setPosts((prev) => (page === 1 ? newPosts : [...prev, ...newPosts]));
        if (newPosts.length < 10) setHasMore(false);
      })
      .finally(() => setLoading(false));
  }, [page]);

  useEffect(() => {
    if (!searchQ.trim()) return setSearchResults([]);
    const t = setTimeout(async () => {
      setSearchLoading(true);
      const res = await fetch(`/api/search?q=${encodeURIComponent(searchQ)}`);
      const data = await res.json();
      setSearchResults(data.users || []);
      setSearchLoading(false);
    }, 300);
    return () => clearTimeout(t);
  }, [searchQ]);

  function openSearch() {
    setShowSearch(true);
    setTimeout(() => searchRef.current?.focus(), 50);
  }

  return (
    <div className="max-w-xl mx-auto">
      {/* Header */}
      <div className="sticky top-0 bg-black border-b border-zinc-800 px-4 py-3 flex items-center justify-between z-20">
        {showSearch ? (
          <div className="flex items-center gap-2 w-full">
            <input
              ref={searchRef}
              type="text"
              placeholder="Search..."
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              className="flex-1 px-3 py-1.5 bg-zinc-900 rounded-lg border border-zinc-700 text-white text-sm placeholder-zinc-500 outline-none"
            />
            <button onClick={() => { setShowSearch(false); setSearchQ(""); setSearchResults([]); }} className="text-zinc-400 text-sm">Cancel</button>
          </div>
        ) : (
          <>
            <h1 className="text-xl font-bold italic">Social</h1>
            <div className="flex items-center gap-4">
              <button onClick={openSearch} className="text-white text-xl">🔍</button>
              <Link href="/notifications" className="text-white text-xl relative">
                🔔
              </Link>
              <Link href="/create" className="text-white text-xl">➕</Link>
            </div>
          </>
        )}
      </div>

      {/* Search dropdown */}
      {showSearch && (searchQ || searchLoading) && (
        <div className="absolute top-14 left-0 right-0 max-w-xl mx-auto bg-zinc-900 border border-zinc-800 rounded-b-xl z-30 shadow-xl">
          {searchLoading && <p className="text-zinc-500 text-sm px-4 py-3">Searching...</p>}
          {!searchLoading && searchResults.length === 0 && searchQ && (
            <p className="text-zinc-500 text-sm px-4 py-3">No users found</p>
          )}
          {searchResults.map((user) => (
            <Link key={user._id} href={`/profile/${user.username}`}
              onClick={() => { setShowSearch(false); setSearchQ(""); setSearchResults([]); }}
              className="flex items-center gap-3 px-4 py-2.5 hover:bg-zinc-800">
              <Image src={user.avatar || "/default-avatar.png"} alt={user.username} width={36} height={36} className="rounded-full w-9 h-9 object-cover" />
              <div>
                <p className="text-white text-sm font-semibold">{user.username}</p>
                {user.name && <p className="text-zinc-400 text-xs">{user.name}</p>}
              </div>
            </Link>
          ))}
          {searchQ && (
            <Link href={`/search?q=${encodeURIComponent(searchQ)}`}
              onClick={() => { setShowSearch(false); setSearchQ(""); }}
              className="block px-4 py-2.5 text-blue-400 text-sm border-t border-zinc-800 hover:bg-zinc-800">
              See all results for "{searchQ}"
            </Link>
          )}
        </div>
      )}

      {/* Stories */}
      <StoriesBar />

      {/* Posts */}
      <div>
        {posts.map((post) => (
          <PostCard key={post._id} post={post} />
        ))}
      </div>

      {loading && (
        <div className="text-center py-8 text-zinc-500 text-sm">Loading...</div>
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
