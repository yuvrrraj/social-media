"use client";
import { useState, useRef, useEffect } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { auth } from "@/lib/firebase";
import MusicPicker, { MusicTrack } from "@/components/MusicPicker";

type CropBox = { x: number; y: number; w: number; h: number }; // % of display container (0-100)

// CropModal: full-screen overlay crop editor
function CropModal({
  src, imgW, imgH, onDone, onCancel,
}: {
  src: string; imgW: number; imgH: number;
  onDone: (box: CropBox) => void; onCancel: () => void;
}) {
  const ASPECT_OPTIONS = [
    { label: "Free", ratio: null },
    { label: "1:1", ratio: 1 },
    { label: "4:5", ratio: 4 / 5 },
    { label: "16:9", ratio: 16 / 9 },
  ];
  const [lockedRatio, setLockedRatio] = useState<number | null>(null);
  const [ratioLabel, setRatioLabel] = useState("Free");
  const [box, setBox] = useState<CropBox>({ x: 10, y: 10, w: 80, h: 80 });
  const [imgLoaded, setImgLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    mode: "move" | "nw" | "ne" | "sw" | "se";
    startX: number; startY: number; startBox: CropBox;
    rect: DOMRect;
  } | null>(null);

  // After image loads, force a re-render so getBoundingClientRect is valid
  useEffect(() => {
    if (imgLoaded && imgRef.current) {
      // image is painted — nothing extra needed, state update triggers re-render
    }
  }, [imgLoaded]);

  function applyRatio(ratio: number | null) {
    setLockedRatio(ratio);
    if (!ratio) return;
    const imgAR = imgW / imgH;
    if (ratio > imgAR) {
      const bw = 80;
      const bh = bw * (imgAR / ratio);
      setBox({ x: 10, y: (100 - bh) / 2, w: bw, h: bh });
    } else {
      const bh = 80;
      const bw = bh * (ratio / imgAR);
      setBox({ x: (100 - bw) / 2, y: 10, w: bw, h: bh });
    }
  }

  function clamp(b: CropBox, ratio: number | null): CropBox {
    let { x, y, w, h } = b;
    const minPct = 5;
    w = Math.max(w, minPct); h = Math.max(h, minPct);
    if (ratio) {
      const imgAR = imgW / imgH;
      h = w * (imgAR / ratio);
    }
    x = Math.max(0, Math.min(x, 100 - w));
    y = Math.max(0, Math.min(y, 100 - h));
    w = Math.min(w, 100 - x); h = Math.min(h, 100 - y);
    return { x, y, w, h };
  }

  function onPointerDown(e: React.PointerEvent, mode: "move" | "nw" | "ne" | "sw" | "se") {
    e.preventDefault(); e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const rect = imgRef.current!.getBoundingClientRect();
    drag.current = { mode, startX: e.clientX, startY: e.clientY, startBox: { ...box }, rect };
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!drag.current) return;
    const { mode, startX, startY, startBox, rect } = drag.current;
    const dpx = ((e.clientX - startX) / rect.width) * 100;
    const dpy = ((e.clientY - startY) / rect.height) * 100;
    let { x, y, w, h } = startBox;
    if (mode === "move") { x += dpx; y += dpy; }
    else if (mode === "se") { w += dpx; h += dpy; }
    else if (mode === "sw") { x += dpx; w -= dpx; h += dpy; }
    else if (mode === "ne") { y += dpy; w += dpx; h -= dpy; }
    else if (mode === "nw") { x += dpx; y += dpy; w -= dpx; h -= dpy; }
    setBox(clamp({ x, y, w, h }, lockedRatio));
  }

  function onPointerUp() { drag.current = null; }

  function handleDone() {
    onDone({
      x: (box.x / 100) * imgW,
      y: (box.y / 100) * imgH,
      w: (box.w / 100) * imgW,
      h: (box.h / 100) * imgH,
    });
  }

  const HANDLE = "absolute w-5 h-5 bg-white rounded-full border-2 border-zinc-800 cursor-pointer z-20 touch-none";

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col">
      <div className="flex items-center justify-between px-4 py-3 shrink-0">
        <button type="button" onClick={onCancel} className="text-white text-sm font-semibold">Cancel</button>
        <span className="text-white text-sm font-semibold">Crop</span>
        <button type="button" onClick={handleDone} className="text-blue-400 text-sm font-semibold">Done</button>
      </div>

      <div className="flex gap-2 px-4 pb-3 shrink-0">
        {ASPECT_OPTIONS.map(({ label, ratio }) => (
          <button key={label} type="button"
            onClick={() => { setRatioLabel(label); applyRatio(ratio); }}
            className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${
              ratioLabel === label ? "bg-white text-black border-white" : "border-zinc-600 text-zinc-400"
            }`}>
            {label}
          </button>
        ))}
      </div>

      {/* Image area */}
      <div
        ref={containerRef}
        className="flex-1 flex items-center justify-center overflow-hidden px-4"
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
      >
        {/* wrapper is exactly the rendered image size */}
        <div className="relative select-none" style={{ display: "inline-block", lineHeight: 0 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={imgRef}
            src={src}
            alt="crop"
            draggable={false}
            onLoad={() => setImgLoaded(true)}
            style={{ display: "block", maxHeight: "70vh", maxWidth: "100%", width: "auto", height: "auto" }}
          />

          {imgLoaded && (
            <>
              {/* Dark overlay with hole cut out for crop area */}
              <svg
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
              >
                <defs>
                  <mask id="cmask">
                    <rect width="100%" height="100%" fill="white" />
                    <rect x={`${box.x}%`} y={`${box.y}%`} width={`${box.w}%`} height={`${box.h}%`} fill="black" />
                  </mask>
                </defs>
                <rect width="100%" height="100%" fill="rgba(0,0,0,0.6)" mask="url(#cmask)" />
                {/* rule-of-thirds */}
                {[1, 2].map((i) => (
                  <g key={i}>
                    <line x1={`${box.x + (box.w * i) / 3}%`} y1={`${box.y}%`} x2={`${box.x + (box.w * i) / 3}%`} y2={`${box.y + box.h}%`} stroke="rgba(255,255,255,0.35)" strokeWidth="1" />
                    <line x1={`${box.x}%`} y1={`${box.y + (box.h * i) / 3}%`} x2={`${box.x + box.w}%`} y2={`${box.y + (box.h * i) / 3}%`} stroke="rgba(255,255,255,0.35)" strokeWidth="1" />
                  </g>
                ))}
                {/* crop border */}
                <rect x={`${box.x}%`} y={`${box.y}%`} width={`${box.w}%`} height={`${box.h}%`} fill="none" stroke="white" strokeWidth="1.5" />
              </svg>

              {/* Move handle (invisible drag area over crop region) */}
              <div
                className="absolute cursor-move z-10 touch-none"
                style={{ left: `${box.x}%`, top: `${box.y}%`, width: `${box.w}%`, height: `${box.h}%` }}
                onPointerDown={(e) => onPointerDown(e, "move")}
              />
              {/* Corner handles */}
              <div className={HANDLE} style={{ left: `calc(${box.x}% - 10px)`, top: `calc(${box.y}% - 10px)` }} onPointerDown={(e) => onPointerDown(e, "nw")} />
              <div className={HANDLE} style={{ left: `calc(${box.x + box.w}% - 10px)`, top: `calc(${box.y}% - 10px)` }} onPointerDown={(e) => onPointerDown(e, "ne")} />
              <div className={HANDLE} style={{ left: `calc(${box.x}% - 10px)`, top: `calc(${box.y + box.h}% - 10px)` }} onPointerDown={(e) => onPointerDown(e, "sw")} />
              <div className={HANDLE} style={{ left: `calc(${box.x + box.w}% - 10px)`, top: `calc(${box.y + box.h}% - 10px)` }} onPointerDown={(e) => onPointerDown(e, "se")} />
            </>
          )}
        </div>
      </div>

      <div className="py-4 text-center text-xs text-zinc-500 shrink-0">Drag to move · drag corners to resize</div>
    </div>
  );
}

type Tab = "post" | "reel" | "story";

async function uploadToCloudinary(
  f: File,
  folder: string,
  resourceType: "image" | "video",
  onProgress: (pct: number) => void
): Promise<string> {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append("file", f);
    formData.append("upload_preset", "social_media");
    formData.append("folder", folder);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `https://api.cloudinary.com/v1_1/${process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME}/${resourceType}/upload`);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100)); };
    xhr.onload = () => {
      const data = JSON.parse(xhr.responseText);
      if (data.secure_url) resolve(data.secure_url);
      else reject(new Error(data.error?.message || "Upload failed"));
    };
    xhr.onerror = () => reject(new Error("Upload failed"));
    xhr.send(formData);
  });
}

type MediaItem = { file: File; preview: string; dimensions: { w: number; h: number } | null; cropBox: CropBox | null };

export default function CreatePage() {
  const [tab, setTab] = useState<Tab>("post");
  const [caption, setCaption] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [music, setMusic] = useState<MusicTrack | null>(null);
  const [storyDuration, setStoryDuration] = useState(30);
  const [reelDuration, setReelDuration] = useState<number | null>(null);
  const [imgDimensions, setImgDimensions] = useState<{ w: number; h: number } | null>(null);
  const [cropBox, setCropBox] = useState<CropBox | null>(null);
  const [showCrop, setShowCrop] = useState(false);
  // multi-media for post tab
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const addMoreRef = useRef<HTMLInputElement>(null);
  const uploadIdRef = useRef(0);
  const router = useRouter();

  function handleTabChange(t: Tab) {
    uploadIdRef.current += 1;
    setTab(t); setFile(null); setPreview(null); setCaption(""); setError(""); setMusic(null); setStoryDuration(30); setReelDuration(null); setImgDimensions(null); setLoading(false); setCropBox(null); setShowCrop(false); setMediaItems([]); setActiveIdx(0);
  }

  function loadMediaItem(f: File): Promise<MediaItem> {
    return new Promise((resolve) => {
      const preview = URL.createObjectURL(f);
      if (f.type.startsWith("image/")) {
        const img = new window.Image();
        img.onload = () => resolve({ file: f, preview, dimensions: { w: img.naturalWidth, h: img.naturalHeight }, cropBox: null });
        img.src = preview;
      } else {
        resolve({ file: f, preview, dimensions: null, cropBox: null });
      }
    });
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    if (tab === "post") {
      const items = await Promise.all(files.map(loadMediaItem));
      setMediaItems(items);
      setActiveIdx(0);
      // keep legacy single-file state in sync for reel/story
    } else {
      const f = files[0];
      setFile(f);
      const url = URL.createObjectURL(f);
      setPreview(url);
      setImgDimensions(null);
      setCropBox(null);
      setShowCrop(false);
      if (f.type.startsWith("image/")) {
        const img = new window.Image();
        img.onload = () => { setImgDimensions({ w: img.naturalWidth, h: img.naturalHeight }); };
        img.src = url;
      }
      if (tab === "reel" && f.type.startsWith("video/")) {
        const vid = document.createElement("video");
        vid.preload = "metadata";
        vid.onloadedmetadata = () => { setReelDuration(vid.duration); };
        vid.src = url;
      }
    }
    e.target.value = "";
  }

  async function handleAddMore(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const items = await Promise.all(files.map(loadMediaItem));
    setMediaItems((prev) => { const next = [...prev, ...items]; setActiveIdx(next.length - 1); return next; });
    e.target.value = "";
  }

  function removeMedia(idx: number) {
    setMediaItems((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      setActiveIdx((a) => Math.min(a, Math.max(0, next.length - 1)));
      return next;
    });
  }

  const activeItem = mediaItems[activeIdx] ?? null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!auth.currentUser) return setError("Please login first");
    if (!file && tab !== "post") return setError("Please select a file");
    setLoading(true);
    setError("");

    const uid = auth.currentUser.uid;
    const label = tab === "post" ? "Post" : tab === "reel" ? "Reel" : "Story";
    const uploadId = ++uploadIdRef.current;

    try {
      sessionStorage.setItem("upload_progress", JSON.stringify({ label, pct: 0, stage: "Uploading...", done: false, error: "" }));
    } catch {}
    setLoading(false);
    router.push("/feed");

    try {
      function saveProgress(pct: number, stage: string) {
        if (uploadIdRef.current !== uploadId) return; // stale upload, ignore
        try { sessionStorage.setItem("upload_progress", JSON.stringify({ label, pct, stage, done: false, error: "" })); } catch {}
        window.dispatchEvent(new Event("upload_progress"));
      }

      if (tab === "post") {
        const uploadedItems: { url: string; type: "image" | "video"; width?: number; height?: number; cropX?: number; cropY?: number; cropW?: number; cropH?: number }[] = [];
        for (let i = 0; i < mediaItems.length; i++) {
          const item = mediaItems[i];
          const mediaType: "image" | "video" = item.file.type.startsWith("video/") ? "video" : "image";
          const url = await uploadToCloudinary(item.file, `posts/${mediaType}s`, mediaType, (pct) =>
            saveProgress(Math.round((i / mediaItems.length) * 100 + pct / mediaItems.length), `Uploading ${i + 1}/${mediaItems.length}...`)
          );
          uploadedItems.push({ url, type: mediaType, width: item.dimensions?.w, height: item.dimensions?.h, cropX: item.cropBox?.x, cropY: item.cropBox?.y, cropW: item.cropBox?.w, cropH: item.cropBox?.h });
        }
        saveProgress(100, "Saving post...");
        const first = uploadedItems[0];
        const res = await fetch("/api/posts", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: uid, caption, mediaUrl: first?.url ?? "", mediaType: first?.type ?? "image", mediaWidth: first?.width, mediaHeight: first?.height, cropX: first?.cropX, cropY: first?.cropY, cropW: first?.cropW, cropH: first?.cropH, mediaItems: uploadedItems, hashtags: caption.match(/#\w+/g)?.map((h) => h.slice(1)) || [], music: music || undefined }),
        });
        if (!res.ok) throw new Error((await res.json()).error || "Failed to save post");
      }

      if (tab === "reel") {
        if (!file || !file.type.startsWith("video/")) throw new Error("Please select a video file");
        const videoUrl = await uploadToCloudinary(file, "reels", "video", (pct) => saveProgress(pct, "Uploading reel..."));
        saveProgress(100, "Saving reel...");
        const res = await fetch("/api/reels", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ uid, videoUrl, caption, hashtags: caption.match(/#\w+/g)?.map((h) => h.slice(1)) || [], duration: reelDuration ?? undefined, muteOriginalAudio: !!music }),
        });
        if (!res.ok) throw new Error((await res.json()).error || "Failed to save reel");
      }

      if (tab === "story") {
        if (!file) throw new Error("Please select a photo or video");
        const mediaType = file.type.startsWith("video/") ? "video" : "image";
        const mediaUrl = await uploadToCloudinary(file, "stories", mediaType, (pct) => saveProgress(pct, "Uploading story..."));
        saveProgress(100, "Saving story...");
        const res = await fetch("/api/stories", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ uid, mediaUrl, mediaType, caption, music: music || undefined, storyDuration }),
        });
        if (!res.ok) throw new Error((await res.json()).error || "Failed to save story");
      }

      if (uploadIdRef.current === uploadId) {
        try { sessionStorage.setItem("upload_progress", JSON.stringify({ label, pct: 100, stage: "Done!", done: true, error: "" })); } catch {}
        window.dispatchEvent(new Event("upload_progress"));
      }
    } catch (err: any) {
      if (uploadIdRef.current === uploadId) {
        try { sessionStorage.setItem("upload_progress", JSON.stringify({ label, pct: 0, stage: "", done: false, error: err.message || "Upload failed" })); } catch {}
        window.dispatchEvent(new Event("upload_progress"));
      }
    }
  }

  const isVideo = file?.type.startsWith("video/");
  const accept = tab === "reel" ? "video/*" : "image/*,video/*";
  const tabLabel = tab === "post" ? "Share Post" : tab === "reel" ? "Share Reel" : "Share Story";
  const activeIsVideo = activeItem?.file.type.startsWith("video/");

  return (
    <div className="max-w-xl mx-auto px-4 py-6">
      <div className="flex rounded-xl overflow-hidden border border-zinc-700 mb-6">
        {(["post", "reel", "story"] as Tab[]).map((t) => (
          <button key={t} onClick={() => handleTabChange(t)}
            className={`flex-1 py-2 text-sm font-semibold capitalize transition-colors ${tab === t ? "bg-zinc-700 text-white" : "text-zinc-400 hover:text-white"}`}>
            {t}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* CropModal — for post tab uses activeItem, others use legacy state */}
        {showCrop && tab === "post" && activeItem && !activeIsVideo && activeItem.dimensions && (
          <CropModal
            src={activeItem.preview}
            imgW={activeItem.dimensions.w}
            imgH={activeItem.dimensions.h}
            onDone={(box) => {
              setMediaItems((prev) => prev.map((it, i) => i === activeIdx ? { ...it, cropBox: box } : it));
              setShowCrop(false);
            }}
            onCancel={() => setShowCrop(false)}
          />
        )}
        {showCrop && tab !== "post" && imgDimensions && preview && (
          <CropModal
            src={preview}
            imgW={imgDimensions.w}
            imgH={imgDimensions.h}
            onDone={(box) => { setCropBox(box); setShowCrop(false); }}
            onCancel={() => setShowCrop(false)}
          />
        )}

        {/* POST TAB: multi-media preview */}
        {tab === "post" ? (
          <>
            <div
              className="w-full bg-zinc-900 rounded-2xl border-2 border-dashed border-zinc-700 flex items-center justify-center overflow-hidden relative"
              style={{ aspectRatio: "1/1", maxHeight: "18rem" }}
            >
              {activeItem ? (
                <>
                  {activeIsVideo ? (
                    <video src={activeItem.preview} className="w-full h-full object-contain" muted />
                  ) : activeItem.cropBox && activeItem.dimensions ? (
                    <div className="w-full h-full overflow-hidden relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={activeItem.preview} alt="preview"
                        style={{ position: "absolute", width: `${(activeItem.dimensions.w / activeItem.cropBox.w) * 100}%`, height: `${(activeItem.dimensions.h / activeItem.cropBox.h) * 100}%`, left: `-${(activeItem.cropBox.x / activeItem.cropBox.w) * 100}%`, top: `-${(activeItem.cropBox.y / activeItem.cropBox.h) * 100}%`, maxWidth: "none" }}
                        draggable={false}
                      />
                    </div>
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={activeItem.preview} alt="preview" className="w-full h-full object-contain" />
                  )}

                  {/* Left / Right arrows */}
                  {mediaItems.length > 1 && activeIdx > 0 && (
                    <button type="button" onClick={() => setActiveIdx((i) => i - 1)}
                      className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/60 rounded-full w-7 h-7 flex items-center justify-center text-white">
                      ‹
                    </button>
                  )}
                  {mediaItems.length > 1 && activeIdx < mediaItems.length - 1 && (
                    <button type="button" onClick={() => setActiveIdx((i) => i + 1)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/60 rounded-full w-7 h-7 flex items-center justify-center text-white">
                      ›
                    </button>
                  )}

                  {/* Dot indicators */}
                  {mediaItems.length > 1 && (
                    <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1">
                      {mediaItems.map((_, i) => (
                        <button key={i} type="button" onClick={() => setActiveIdx(i)}
                          className={`w-1.5 h-1.5 rounded-full transition-colors ${i === activeIdx ? "bg-blue-400" : "bg-white/50"}`}
                        />
                      ))}
                    </div>
                  )}

                  {/* Count badge */}
                  {mediaItems.length > 1 && (
                    <div className="absolute top-2 right-2 bg-black/60 text-white text-xs px-2 py-0.5 rounded-full">
                      {activeIdx + 1}/{mediaItems.length}
                    </div>
                  )}
                </>
              ) : (
                <div onClick={() => fileRef.current?.click()} className="text-center text-zinc-500 space-y-2 p-6 cursor-pointer w-full h-full flex flex-col items-center justify-center">
                  <svg className="mx-auto" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="m21 15-5-5L5 21" />
                  </svg>
                  <p className="text-sm">Tap to select photos or videos</p>
                  <p className="text-xs text-zinc-600">Select multiple at once</p>
                </div>
              )}
            </div>

            {/* Thumbnail strip */}
            {mediaItems.length > 0 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {mediaItems.map((item, i) => (
                  <div key={i} onClick={() => setActiveIdx(i)}
                    className={`relative shrink-0 w-16 h-16 rounded-lg overflow-hidden cursor-pointer border-2 transition-colors ${i === activeIdx ? "border-blue-400" : "border-transparent"}`}>
                    {item.file.type.startsWith("video/") ? (
                      <video src={item.preview} className="w-full h-full object-cover" muted />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.preview} alt="" className="w-full h-full object-cover" />
                    )}
                    {/* number badge */}
                    <div className="absolute top-0.5 left-0.5 bg-black/60 text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-bold">{i + 1}</div>
                    {/* remove */}
                    <button type="button" onClick={(e) => { e.stopPropagation(); removeMedia(i); }}
                      className="absolute top-0.5 right-0.5 bg-black/70 text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] leading-none">
                      ×
                    </button>
                  </div>
                ))}
                {/* Add more button */}
                <button type="button" onClick={() => addMoreRef.current?.click()}
                  className="shrink-0 w-16 h-16 rounded-lg border-2 border-dashed border-zinc-600 flex items-center justify-center text-zinc-400 hover:text-white hover:border-zinc-400 transition-colors text-2xl">
                  +
                </button>
              </div>
            )}
            <input ref={addMoreRef} type="file" accept="image/*,video/*" multiple onChange={handleAddMore} className="hidden" />
          </>
        ) : (
          /* REEL / STORY: single file preview */
          <div
            onClick={() => fileRef.current?.click()}
            className="w-full bg-zinc-900 rounded-2xl border-2 border-dashed border-zinc-700 flex items-center justify-center cursor-pointer overflow-hidden"
            style={{ aspectRatio: cropBox && imgDimensions ? `${cropBox.w / cropBox.h}` : "1/1", maxHeight: "18rem" }}
          >
            {preview ? (
              isVideo ? (
                <video src={preview} className="w-full h-full object-contain" muted />
              ) : cropBox && imgDimensions ? (
                <div className="w-full h-full overflow-hidden relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={preview} alt="preview"
                    style={{ position: "absolute", width: `${(imgDimensions.w / cropBox.w) * 100}%`, height: `${(imgDimensions.h / cropBox.h) * 100}%`, left: `-${(cropBox.x / cropBox.w) * 100}%`, top: `-${(cropBox.y / cropBox.h) * 100}%`, maxWidth: "none" }}
                    draggable={false}
                  />
                </div>
              ) : (
                <Image src={preview} alt="preview" width={600} height={600} className="w-full h-full object-contain" />
              )
            ) : (
              <div className="text-center text-zinc-500 space-y-2 p-6">
                {tab === "reel" ? (
                  <svg className="mx-auto" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="23 7 16 12 23 17 23 7" /><rect x="1" y="5" width="15" height="14" rx="2" />
                  </svg>
                ) : (
                  <svg className="mx-auto" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="m21 15-5-5L5 21" />
                  </svg>
                )}
                <p className="text-sm">{tab === "reel" ? "Tap to select a video" : "Tap to select photo or video"}</p>
                {tab === "story" && <p className="text-xs text-zinc-600">Stories disappear after 24 hours</p>}
              </div>
            )}
          </div>
        )}
        <input ref={fileRef} type="file" accept={accept} multiple={tab === "post"} onChange={handleFile} className="hidden" />

        {/* Crop button — post tab: crop active item; others: legacy */}
        {tab === "post" && activeItem && !activeIsVideo && activeItem.dimensions && (
          <button type="button" onClick={() => setShowCrop(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl border border-zinc-700 text-sm text-zinc-300 hover:text-white hover:border-zinc-500 transition-colors">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 2v14a2 2 0 0 0 2 2h14" /><path d="M18 22V8a2 2 0 0 0-2-2H2" />
            </svg>
            {activeItem.cropBox ? "Edit Crop" : "Crop Image"}
            {activeItem.cropBox && <span className="text-xs text-blue-400 ml-1">✓ cropped</span>}
          </button>
        )}
        {tab !== "post" && preview && !isVideo && imgDimensions && (
          <button type="button" onClick={() => setShowCrop(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl border border-zinc-700 text-sm text-zinc-300 hover:text-white hover:border-zinc-500 transition-colors">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 2v14a2 2 0 0 0 2 2h14" /><path d="M18 22V8a2 2 0 0 0-2-2H2" />
            </svg>
            {cropBox ? "Edit Crop" : "Crop Image"}
            {cropBox && <span className="text-xs text-blue-400 ml-1">✓ cropped</span>}
          </button>
        )}

        {/* Reel duration timeline */}
        {tab === "reel" && reelDuration && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-zinc-400">
              <span>0:00</span>
              <span className={`font-semibold ${music ? "text-red-400" : "text-blue-400"}`}>
                {Math.floor(reelDuration / 60)}:{String(Math.floor(reelDuration % 60)).padStart(2, "0")} duration
              </span>
              <span>{Math.floor(reelDuration / 60)}:{String(Math.floor(reelDuration % 60)).padStart(2, "0")}</span>
            </div>
            <div className="relative h-6 bg-zinc-800 rounded-full overflow-hidden">
              <div className="absolute inset-y-0 left-0 bg-blue-600 rounded-full w-full" />
              {music && (
                <div
                  className="absolute inset-y-0 bg-red-500 rounded-full"
                  style={{
                    left: `${((music.startTime ?? 0) / reelDuration) * 100}%`,
                    width: `${(((music.endTime ?? 30) - (music.startTime ?? 0)) / reelDuration) * 100}%`,
                  }}
                />
              )}
            </div>
            {music && (
              <p className="text-xs text-zinc-500 text-center">
                🎵 Music overlay: {Math.floor((music.startTime ?? 0) / 60)}:{String(Math.floor((music.startTime ?? 0) % 60)).padStart(2, "0")} – {Math.floor((music.endTime ?? 30) / 60)}:{String(Math.floor((music.endTime ?? 30) % 60)).padStart(2, "0")} · original audio muted
              </p>
            )}
          </div>
        )}

        <MusicPicker selected={music} onSelect={setMusic} reelDuration={tab === "reel" && reelDuration ? reelDuration : undefined} />

        {tab === "story" && (
          <div className="space-y-2">
            <p className="text-xs text-zinc-400 font-medium">Story display time</p>
            <div className="flex gap-2">
              {[30, 45, 60, 90].map((s) => (
                <button key={s} type="button" onClick={() => setStoryDuration(s)}
                  className={`flex-1 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                    storyDuration === s ? "bg-purple-600 border-purple-600 text-white" : "bg-zinc-900 border-zinc-700 text-zinc-400 hover:text-white"
                  }`}>
                  {s}s
                </button>
              ))}
            </div>
          </div>
        )}

        <textarea
          placeholder={tab === "reel" ? "Add a caption... #hashtags" : tab === "story" ? "Add text to your story..." : "Write a caption... #hashtags"}
          value={caption} onChange={(e) => setCaption(e.target.value)} rows={3}
          className="w-full px-4 py-3 bg-zinc-900 rounded-xl border border-zinc-700 focus:outline-none focus:border-zinc-500 text-white placeholder-zinc-500 resize-none"
        />

        {error && <p className="text-red-500 text-sm">{error}</p>}

        <button type="submit" disabled={loading || (tab === "post" ? (mediaItems.length === 0 && !caption) : !file)}
          className="w-full py-3 bg-blue-600 rounded-xl font-semibold hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed">
          {loading ? "Starting..." : tabLabel}
        </button>
      </form>
    </div>
  );
}
