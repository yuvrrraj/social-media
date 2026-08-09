import { NextRequest, NextResponse } from "next/server";

async function getToken() {
  const id = process.env.SPOTIFY_CLIENT_ID!;
  const secret = process.env.SPOTIFY_CLIENT_SECRET!;
  const basic = Buffer.from(`${id}:${secret}`).toString("base64");
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
  });
  const data = await res.json();
  return data.access_token as string;
}

export async function GET(req: NextRequest) {
  const q = new URL(req.url).searchParams.get("q");
  if (!q) return NextResponse.json({ items: [] });

  try {
    const token = await getToken();
    const res = await fetch(
      `https://api.spotify.com/v1/search?q=${encodeURIComponent(q)}&type=track&limit=15&market=US`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    const data = await res.json();
    if (!res.ok) return NextResponse.json({ error: data.error?.message }, { status: 500 });

    const items = (data.tracks?.items || []).map((t: any) => ({
      trackId: t.id,
      title: t.name,
      artist: t.artists.map((a: any) => a.name).join(", "),
      album: t.album.name,
      albumArt: t.album.images?.[1]?.url || t.album.images?.[0]?.url || "",
      previewUrl: t.preview_url || null,
      durationMs: t.duration_ms,
    }));

    return NextResponse.json({ items });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
