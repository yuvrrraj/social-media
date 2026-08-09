"use client";
import { useState, useRef, useCallback, useEffect } from "react";
import Image from "next/image";

export type MusicTrack = {
  source: "youtube";
  videoId?: string;
  channel?: string;
  startTime?: number;
  endTime?: number;
  title: string;
  thumbnail?: string;
};

const MAX_CLIP = 60;

function fmt(s: number) {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

function TrimSlider({ start, end, total, onChange }: { start: number; end: number; total: number; onChange: (s: number, e: number) => void }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const dragging = useRef<"start" | "end" | "range" | null>(null);
  const dragStartX = useRef(0);
  const dragStartVals = useRef({ start: 0, end: 0 });

  function pxToVal(px: number) {
    return Math.max(0, Math.min(total, (px / (trackRef.current?.offsetWidth || 1)) * total));
  }
  function getClientX(e: MouseEvent | TouchEvent) {
    return "touches" in e ? e.touches[0].clientX : e.clientX;
  }
  const onMove = useCallback((e: MouseEvent | TouchEvent) => {
    if (!dragging.current || !trackRef.current) return;
    const val = pxToVal(getClientX(e) - trackRef.current.getBoundingClientRect().left);
    const { start: ds, end: de } = dragStartVals.current;
    if (dragging.current === "start") {
      const ns = Math.min(val, end - 1);
      onChange(Math.max(0, ns), Math.min(ns + MAX_CLIP, total));
    } else if (dragging.current === "end") {
      const ne = Math.max(val, start + 1);
      onChange(Math.max(ne - MAX_CLIP, 0), Math.min(ne, total));
    } else {
      const dv = ((getClientX(e) - dragStartX.current) / (trackRef.current.offsetWidth || 1)) * total;
      const dur = de - ds;
      let ns = Math.max(0, ds + dv);
      let ne = ns + dur;
      if (ne > total) { ne = total; ns = ne - dur; }
      onChange(ns, ne);
    }
  }, [start, end, onChange]);
  const onUp = useCallback(() => { dragging.current = null; }, []);
  useEffect(() => {
    window.addEventListener("mousemove", onMove);
    window.addEventListener("touchmove", onMove);
    window.addEventListener("mouseup", onUp);
    window.addEventListener("touchend", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("mouseup", onUp);
      window.removeEventListener("touchend", onUp);
    };
  }, [onMove, onUp]);

  const startPct = (start / total) * 100;
  const endPct = (end / total) * 100;
  function startDrag(type: "start" | "end" | "range", e: React.MouseEvent | React.TouchEvent) {
    e.preventDefault();
    dragging.current = type;
    dragStartX.current = "touches" in e.nativeEvent ? e.nativeEvent.touches[0].clientX : (e as React.MouseEvent).clientX;
    dragStartVals.current = { start, end };
  }

  return (
    <div className="px-4 py-2 select-none">
      <div className="flex justify-between text-xs text-zinc-400 mb-2">
        <span className="text-red-400 font-semibold">{fmt(start)}</span>
        <span className="text-zinc-500">{fmt(end - start)}s clip</span>
        <span className="text-red-400 font-semibold">{fmt(end)}</span>
      </div>
      <div ref={trackRef} className="relative h-10 flex items-center cursor-pointer">
        <div className="absolute inset-0 flex items-center gap-px">
          {Array.from({ length: 60 }).map((_, i) => {
            const inRange = (i / 60) * total >= start && (i / 60) * total <= end;
            const h = [40, 60, 80, 55, 70, 45, 90, 65, 50, 75][i % 10];
            return <div key={i} style={{ height: `${h}%`, flex: 1 }} className={`rounded-sm ${inRange ? "bg-red-500" : "bg-zinc-700"}`} />;
          })}
        </div>
        <div className="absolute top-0 bottom-0 bg-red-500/20 border-t-2 border-b-2 border-red-500 cursor-grab"
          style={{ left: `${startPct}%`, width: `${endPct - startPct}%` }}
          onMouseDown={(e) => startDrag("range", e)} onTouchStart={(e) => startDrag("range", e)} />
        <div className="absolute top-0 bottom-0 w-4 -ml-2 flex items-center justify-center cursor-ew-resize z-10"
          style={{ left: `${startPct}%` }} onMouseDown={(e) => startDrag("start", e)} onTouchStart={(e) => startDrag("start", e)}>
          <div className="w-3 h-full bg-red-500 rounded-l-md flex items-center justify-center"><div className="w-0.5 h-4 bg-white/70 rounded" /></div>
        </div>
        <div className="absolute top-0 bottom-0 w-4 -mr-2 flex items-center justify-center cursor-ew-resize z-10"
          style={{ left: `${endPct}%` }} onMouseDown={(e) => startDrag("end", e)} onTouchStart={(e) => startDrag("end", e)}>
          <div className="w-3 h-full bg-red-500 rounded-r-md flex items-center justify-center"><div className="w-0.5 h-4 bg-white/70 rounded" /></div>
        </div>
      </div>
      <p className="text-xs text-zinc-600 text-center mt-2">Drag handles to trim · Max {MAX_CLIP}s</p>
    </div>
  );
}

export default function MusicPicker({ selected, onSelect, reelDuration }: { selected: MusicTrack | null; onSelect: (track: MusicTrack | null) => void; reelDuration?: number }) {
  const TOTAL = reelDuration && reelDuration > 0 ? Math.ceil(reelDuration) : 240;
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"search" | "trim">("search");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [trending, setTrending] = useState<any[]>([]);
  const [trendingLoading, setTrendingLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pending, setPending] = useState<any | null>(null);
  const [startTime, setStartTime] = useState(0);
  const [endTime, setEndTime] = useState(30);
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const [trimPreviewing, setTrimPreviewing] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!open) return;
    setTrendingLoading(true);
    setTrending([]);
    fetch("/api/music/trending")
      .then((r) => r.json())
      .then((d) => setTrending(d.youtube || []))
      .catch(() => setTrending([]))
      .finally(() => setTrendingLoading(false));
  }, [open]);

  function handleSearch(val: string) {
    setQuery(val);
    setResults([]);
    if (debounce.current) clearTimeout(debounce.current);
    if (!val.trim()) return;
    debounce.current = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/youtube?q=${encodeURIComponent(val + " music")}`);
        const data = await res.json();
        setResults(data.items || []);
      } finally { setLoading(false); }
    }, 500);
  }

  function togglePreview(videoId: string) {
    setPreviewingId((prev) => prev === videoId ? null : videoId);
  }

  function pickTrack(track: any) {
    setPreviewingId(null);
    setPending(track);
    setStartTime(0);
    setEndTime(30);
    setTrimPreviewing(false);
    setStep("trim");
  }

  function confirmTrack() {
    if (!pending) return;
    onSelect({ source: "youtube", videoId: pending.videoId, title: pending.title, channel: pending.channel, thumbnail: pending.thumbnail, startTime: Math.floor(startTime), endTime: Math.floor(endTime) });
    closeModal();
  }

  function handleTrimPreview() {
    setTrimPreviewing(false);
    if (stopTimer.current) clearTimeout(stopTimer.current);
    setTimeout(() => {
      setIframeKey((k) => k + 1);
      setTrimPreviewing(true);
      stopTimer.current = setTimeout(() => setTrimPreviewing(false), (endTime - startTime) * 1000);
    }, 50);
  }

  function closeModal() {
    setOpen(false); setStep("search"); setQuery(""); setResults([]); setTrimPreviewing(false); setPreviewingId(null);
    if (stopTimer.current) clearTimeout(stopTimer.current);
  }

  const displayList = query.trim() ? results : trending;

  return (
    <>
      {/* Trigger */}
      <button type="button" onClick={() => { setOpen(true); setStep("search"); }}
        className="w-full flex items-center gap-3 px-4 py-3 bg-zinc-900 rounded-xl border border-zinc-700 hover:border-zinc-500 transition-colors">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" className="text-red-500 shrink-0">
          <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
        </svg>
        {selected ? (
          <div className="flex-1 text-left overflow-hidden">
            <p className="text-xs font-semibold text-red-400 truncate">{selected.title}</p>
            <p className="text-xs text-zinc-500 truncate">{fmt(selected.startTime ?? 0)} – {fmt(selected.endTime ?? 30)} · {selected.channel}</p>
          </div>
        ) : <span className="text-sm text-zinc-400">Add music</span>}
        {selected && (
          <button type="button" onClick={(e) => { e.stopPropagation(); onSelect(null); }} className="text-zinc-500 hover:text-white ml-auto shrink-0">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        )}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70" onClick={closeModal}>
          <div className="bg-zinc-900 w-full max-w-md rounded-t-2xl flex flex-col max-h-[88vh]" onClick={(e) => e.stopPropagation()}>

            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800 shrink-0">
              {step === "trim" ? (
                <button type="button" onClick={() => { setStep("search"); setTrimPreviewing(false); setPreviewingId(null); }} className="text-zinc-400 hover:text-white">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
                </button>
              ) : <div className="w-5" />}
              <p className="font-semibold text-sm">{step === "trim" ? "Trim Music" : "Add Music"}</p>
              <button type="button" onClick={closeModal} className="text-zinc-400 text-xl leading-none">✕</button>
            </div>

            {step === "search" && (
              <>
                {/* Search input */}
                <div className="px-4 py-3 shrink-0">
                  <div className="relative">
                    <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                    </svg>
                    <input autoFocus value={query} onChange={(e) => handleSearch(e.target.value)}
                      placeholder="Search YouTube music..."
                      className="w-full pl-9 pr-4 py-2.5 bg-zinc-800 rounded-xl border border-zinc-700 focus:outline-none focus:border-red-500 text-sm" />
                  </div>
                </div>

                {/* List */}
                <div className="overflow-y-auto flex-1 px-4 pb-4">
                  {!query.trim() && (
                    <div className="flex items-center gap-2 mb-3">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18" /><polyline points="17 6 23 6 23 12" /></svg>
                      <span className="text-xs font-semibold text-amber-400">Trending Audio</span>
                    </div>
                  )}

                  {(loading || trendingLoading) && (
                    <div className="flex justify-center py-8">
                      <div className="w-5 h-5 border-2 border-red-500 border-t-transparent rounded-full animate-spin" />
                    </div>
                  )}

                  {!loading && !trendingLoading && query && displayList.length === 0 && (
                    <p className="text-zinc-500 text-sm text-center py-8">No results found</p>
                  )}

                  {!loading && !trendingLoading && displayList.map((track: any, i: number) => (
                    <div key={track.videoId || i} className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-zinc-800 transition-colors">
                      {track.thumbnail && (
                        <div className="relative shrink-0">
                          <Image src={track.thumbnail} alt={track.title} width={48} height={48} className="w-12 h-12 rounded-lg object-cover" />
                          {/* Play overlay on thumbnail */}
                          <button type="button" onClick={() => togglePreview(track.videoId)}
                            className="absolute inset-0 flex items-center justify-center bg-black/40 rounded-lg hover:bg-black/60 transition-colors">
                            {previewingId === track.videoId
                              ? <svg width="14" height="14" viewBox="0 0 24 24" fill="white"><rect x="6" y="4" width="4" height="16" /><rect x="14" y="4" width="4" height="16" /></svg>
                              : <svg width="14" height="14" viewBox="0 0 24 24" fill="white"><polygon points="5 3 19 12 5 21 5 3" /></svg>}
                          </button>
                        </div>
                      )}
                      <div className="flex-1 overflow-hidden">
                        <p className="text-sm text-white font-medium truncate">{track.title}</p>
                        <p className="text-xs text-zinc-500 truncate">{track.channel}</p>
                      </div>
                      <button type="button" onClick={() => pickTrack(track)}
                        className="px-3 py-1.5 rounded-full bg-red-600 text-white text-xs font-bold hover:bg-red-500 transition-colors shrink-0">
                        Use
                      </button>
                    </div>
                  ))}

                  {/* Hidden preview iframe */}
                  {previewingId && (
                    <iframe key={previewingId} className="hidden"
                      src={`https://www.youtube.com/embed/${previewingId}?autoplay=1&controls=0`}
                      allow="autoplay" />
                  )}
                </div>
              </>
            )}

            {/* Trim step */}
            {step === "trim" && pending && (
              <div className="flex flex-col flex-1 overflow-hidden">
                <div className="flex items-center gap-3 px-4 py-3 shrink-0">
                  {pending.thumbnail && <Image src={pending.thumbnail} alt={pending.title} width={44} height={44} className="w-11 h-11 rounded-lg object-cover shrink-0" />}
                  <div className="flex-1 overflow-hidden">
                    <p className="text-sm font-semibold text-white truncate">{pending.title}</p>
                    <p className="text-xs text-zinc-500 truncate">{pending.channel}</p>
                  </div>
                </div>

                {trimPreviewing && (
                  <iframe key={iframeKey} className="hidden"
                    src={`https://www.youtube.com/embed/${pending.videoId}?autoplay=1&controls=0&start=${Math.floor(startTime)}&end=${Math.floor(endTime)}`}
                    allow="autoplay" />
                )}

                <div className="px-2 py-2 shrink-0">
                  <TrimSlider start={startTime} end={endTime} total={TOTAL}
                    onChange={(s, e) => { setStartTime(s); setEndTime(e); setTrimPreviewing(false); if (stopTimer.current) clearTimeout(stopTimer.current); }} />
                </div>

                <div className="flex items-center gap-3 px-4 py-2 shrink-0">
                  {[{ label: "Start", val: startTime, set: (v: number) => { setStartTime(v); if (endTime - v > MAX_CLIP) setEndTime(v + MAX_CLIP); } },
                    { label: "End", val: endTime, set: (v: number) => { setEndTime(v); if (v - startTime > MAX_CLIP) setStartTime(v - MAX_CLIP); } }]
                    .map(({ label, val, set }, i) => (
                      <div key={i} className="flex-1">
                        <p className="text-xs text-zinc-500 mb-1">{label}</p>
                        <input type="number" min={0} max={TOTAL} value={Math.floor(val)}
                          onChange={(e) => set(Math.max(0, Math.min(Number(e.target.value), TOTAL)))}
                          className="w-full px-3 py-2 bg-zinc-800 rounded-lg border border-zinc-700 text-sm text-white focus:outline-none focus:border-red-500 text-center" />
                        <p className="text-xs text-zinc-600 text-center mt-0.5">seconds</p>
                      </div>
                    ))}
                </div>

                <div className="flex justify-center py-1 shrink-0">
                  <span className="text-xs bg-red-500/20 text-red-300 px-3 py-1 rounded-full">
                    {fmt(startTime)} – {fmt(endTime)} · {Math.floor(endTime - startTime)}s selected
                  </span>
                </div>

                <div className="flex gap-3 px-4 py-4 shrink-0 border-t border-zinc-800 mt-auto">
                  <button type="button" onClick={handleTrimPreview}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-sm font-medium transition-colors">
                    {trimPreviewing
                      ? <><svg width="14" height="14" viewBox="0 0 24 24" fill="white"><rect x="6" y="4" width="4" height="16" /><rect x="14" y="4" width="4" height="16" /></svg>Stop</>
                      : <><svg width="14" height="14" viewBox="0 0 24 24" fill="white"><polygon points="5 3 19 12 5 21 5 3" /></svg>Preview</>}
                  </button>
                  <button type="button" onClick={confirmTrack}
                    className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-sm font-semibold transition-colors">
                    Use this clip
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
