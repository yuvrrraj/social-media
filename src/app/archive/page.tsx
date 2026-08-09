"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { auth } from "@/lib/firebase";

export default function ArchivePage() {
  const router = useRouter();
  const [posts, setPosts] = useState<any[]>([]);
  const [reels, setReels] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"posts" | "reels">("posts");
  const [selected, setSelected] = useState<{ item: any; type: "post" | "reel" } | null>(null);
  const [acting, setActing] = useState(false);

  useEffect(() => {
    const unsub = auth.onAuthStateChanged(async (u) => {
      if (!u) return router.push("/login");
      const res = await fetch(`/api/users/${u.uid}/archive`);
      if (res.ok) {
        const d = await res.json();
        setPosts(d.posts || []);
        setReels(d.reels || []);
      }
      setLoading(false);
    });
    return () => unsub();
  }, [router]);

  async function unarchive() {
    if (!selected) return;
    setActing(true);
    const { item, type } = selected;
    await fetch(`/api/${type === "post" ? "posts" : "reels"}/${item._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isArchived: false }),
    });
    if (type === "post") setPosts((p) => p.filter((x) => x._id !== item._id));
    else setReels((r) => r.filter((x) => x._id !== item._id));
    setSelected(null);
    setActing(false);
  }

  async function deleteItem() {
    if (!selected) return;
    setActing(true);
    const { item, type } = selected;
    await fetch(`/api/${type === "post" ? "posts" : "reels"}/${item._id}`, { method: "DELETE" });
    if (type === "post") setPosts((p) => p.filter((x) => x._id !== item._id));
    else setReels((r) => r.filter((x) => x._id !== item._id));
    setSelected(null);
    setActing(false);
  }

  const items = tab === "posts" ? posts : reels;

  return (
    <div className="min-h-screen w-full pb-20">
      <div className="sticky top-0 bg-black border-b border-zinc-800 px-4 py-3 flex items-center gap-3 z-10">
        <button onClick={() => router.back()} className="text-white">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12H5M12 5l-7 7 7 7" />
          </svg>
        </button>
        <span className="font-semibold text-white flex-1">Archive</span>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-zinc-800">
        <button
          onClick={() => setTab("posts")}
          className={`flex-1 py-3 text-sm font-semibold transition-colors ${tab === "posts" ? "text-white border-b-2 border-white" : "text-zinc-500"}`}
        >
          Posts
        </button>
        <button
          onClick={() => setTab("reels")}
          className={`flex-1 py-3 text-sm font-semibold transition-colors ${tab === "reels" ? "text-white border-b-2 border-white" : "text-zinc-500"}`}
        >
          Reels
        </button>
      </div>

      {loading && (
        <div className="grid grid-cols-3 gap-0.5 mt-1 animate-pulse">
          {[...Array(6)].map((_, i) => <div key={i} className="aspect-square bg-zinc-800" />)}
        </div>
      )}

      {!loading && items.length === 0 && (
        <div className="text-center py-20 text-zinc-500">
          <p className="text-4xl mb-3">🗄️</p>
          <p>No archived {tab}</p>
        </div>
      )}

      <div className="grid grid-cols-3 gap-0.5 mt-1">
        {items.map((item) => {
          const mediaUrl = tab === "posts" ? item.mediaUrl : item.thumbnailUrl || item.videoUrl;
          const isVideo = tab === "reels" || item.mediaType === "video";
          return (
            <button key={item._id} onClick={() => setSelected({ item, type: tab === "posts" ? "post" : "reel" })} className="aspect-square relative block">
              {mediaUrl ? (
                isVideo && tab === "reels" ? (
                  <video src={item.videoUrl} poster={item.thumbnailUrl} className="w-full h-full object-cover" />
                ) : isVideo ? (
                  <video src={mediaUrl} className="w-full h-full object-cover" />
                ) : (
                  <Image src={mediaUrl} alt="media" fill className="object-cover" />
                )
              ) : (
                <div className="w-full h-full bg-zinc-900 flex items-center justify-center p-2">
                  <p className="text-zinc-400 text-xs line-clamp-3 text-center">{item.caption}</p>
                </div>
              )}
              {tab === "reels" && (
                <div className="absolute top-1 right-1">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="white"><path d="M15 10l4.553-2.277A1 1 0 0 1 21 8.618v6.764a1 1 0 0 1-1.447.894L15 14M3 8a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8z" /></svg>
                </div>
              )}
              <div className="absolute inset-0 bg-black/20" />
            </button>
          );
        })}
      </div>

      {/* Action sheet */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60" onClick={() => setSelected(null)}>
          <div className="bg-zinc-900 w-full max-w-md rounded-t-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            {(selected.item.mediaUrl || selected.item.videoUrl) && (
              <div className="w-full aspect-square relative max-h-64 overflow-hidden">
                {selected.type === "reel" || selected.item.mediaType === "video" ? (
                  <video src={selected.item.videoUrl || selected.item.mediaUrl} className="w-full h-full object-cover" />
                ) : (
                  <Image src={selected.item.mediaUrl} alt="media" fill className="object-cover" />
                )}
              </div>
            )}
            <button
              onClick={unarchive}
              disabled={acting}
              className="w-full flex items-center gap-3 px-4 py-4 hover:bg-zinc-800 border-b border-zinc-800 text-white text-sm"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="1 4 1 10 7 10" /><path d="M3.51 15a9 9 0 1 0 .49-3.51" />
              </svg>
              Show on Profile (Unarchive)
            </button>
            <button
              onClick={deleteItem}
              disabled={acting}
              className="w-full flex items-center gap-3 px-4 py-4 hover:bg-zinc-800 text-red-500 text-sm"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6M14 11v6" /><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
              </svg>
              Delete Permanently
            </button>
            <button onClick={() => setSelected(null)} className="w-full py-4 text-zinc-400 text-sm border-t border-zinc-800">
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
