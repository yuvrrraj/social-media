"use client";
import { useState, useRef } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { auth } from "@/lib/firebase";

export default function CreatePage() {
  const [caption, setCaption] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!auth.currentUser) return setError("Please login first");
    setLoading(true);
    setError("");

    try {
      let imageUrl = "";
      if (file) {
        const form = new FormData();
        form.append("file", file);
        const res = await fetch("/api/upload/image", { method: "POST", body: form });
        const data = await res.json();
        imageUrl = data.url;
      }

      await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: auth.currentUser.uid,
          caption,
          images: imageUrl ? [imageUrl] : [],
          hashtags: caption.match(/#\w+/g)?.map((h) => h.slice(1)) || [],
        }),
      });

      router.push("/feed");
    } catch {
      setError("Failed to create post");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-6">
      <h1 className="text-xl font-bold mb-6">New Post</h1>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div
          onClick={() => fileRef.current?.click()}
          className="w-full aspect-square bg-zinc-900 rounded-2xl border-2 border-dashed border-zinc-700 flex items-center justify-center cursor-pointer overflow-hidden"
        >
          {preview ? (
            <Image src={preview} alt="preview" width={600} height={600} className="w-full h-full object-cover" />
          ) : (
            <div className="text-center text-zinc-500">
              <p className="text-4xl mb-2">📷</p>
              <p className="text-sm">Tap to select photo</p>
            </div>
          )}
        </div>
        <input ref={fileRef} type="file" accept="image/*" onChange={handleFile} className="hidden" />

        <textarea
          placeholder="Write a caption... #hashtags"
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          rows={3}
          className="w-full px-4 py-3 bg-zinc-900 rounded-xl border border-zinc-700 focus:outline-none focus:border-zinc-500 text-white placeholder-zinc-500 resize-none"
        />

        {error && <p className="text-red-500 text-sm">{error}</p>}

        <button
          type="submit"
          disabled={loading || (!file && !caption)}
          className="w-full py-3 bg-blue-600 rounded-xl font-semibold hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {loading ? "Posting..." : "Share Post"}
        </button>
      </form>
    </div>
  );
}
