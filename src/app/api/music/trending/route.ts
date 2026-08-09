import { NextResponse } from "next/server";

async function getSpotifyToken() {
  const basic = Buffer.from(`${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`).toString("base64");
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
    cache: "no-store",
  });
  const data = await res.json();
  return data.access_token as string;
}

// Multiple playlist IDs to try — increases chance of getting preview_url tracks
const PLAYLIST_IDS = [
  "37i9dQZF1DXcBWIGoYBM5M", // Today's Top Hits
  "37i9dQZF1DX0XUsuxWHRQd", // RapCaviar
  "37i9dQZF1DX4dyzvuaRJ0n", // mint
];

export async function GET() {
  let spotify: any[] = [];
  let youtube: any[] = [];

  try {
    const token = await getSpotifyToken();

    // Try playlists until we get enough tracks with preview_url
    for (const pid of PLAYLIST_IDS) {
      if (spotify.length >= 10) break;
      try {
        const res = await fetch(
          `https://api.spotify.com/v1/playlists/${pid}/tracks?limit=50&fields=items(track(id,name,artists,album,preview_url,duration_ms))`,
          { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
        );
        const data = await res.json();
        const tracks = (data.items || [])
          .map((item: any) => item.track)
          .filter((t: any) => t && t.preview_url) // only tracks with preview
          .map((t: any) => ({
            source: "spotify",
            trackId: t.id,
            title: t.name,
            artist: t.artists?.map((a: any) => a.name).join(", "),
            albumArt: t.album?.images?.[1]?.url || t.album?.images?.[0]?.url || "",
            previewUrl: t.preview_url,
            durationMs: t.duration_ms,
            thumbnail: t.album?.images?.[1]?.url || "",
          }));
        // merge, avoid duplicates
        const existing = new Set(spotify.map((s: any) => s.trackId));
        spotify.push(...tracks.filter((t: any) => !existing.has(t.trackId)));
      } catch {}
    }
    spotify = spotify.slice(0, 15);
  } catch {}

  try {
    const ytRes = await fetch(
      `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoCategoryId=10&maxResults=15&q=trending+music&key=${process.env.YOUTUBE_API_KEY}`,
      { cache: "no-store" }
    );
    const ytData = await ytRes.json();
    youtube = (ytData.items || [])
      .filter((item: any) => item.id?.videoId)
      .map((item: any) => ({
        source: "youtube",
        videoId: item.id.videoId,
        title: item.snippet?.title,
        channel: item.snippet?.channelTitle,
        thumbnail: item.snippet?.thumbnails?.medium?.url || item.snippet?.thumbnails?.default?.url,
        startTime: 0,
        endTime: 30,
      }));
  } catch {}

  return NextResponse.json({ spotify, youtube });
}
