import { NextResponse } from "next/server";

// Returns a client-credentials access token for Spotify API (search only, no user login)
export async function GET() {
  const id = process.env.SPOTIFY_CLIENT_ID!;
  const secret = process.env.SPOTIFY_CLIENT_SECRET!;
  const basic = Buffer.from(`${id}:${secret}`).toString("base64");

  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    next: { revalidate: 3500 }, // cache ~1hr (token lasts 3600s)
  });

  const data = await res.json();
  if (!res.ok) return NextResponse.json({ error: data.error }, { status: 500 });
  return NextResponse.json({ access_token: data.access_token });
}
