import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code");
  const error = searchParams.get("error");

  if (error || !code) {
    return NextResponse.redirect(new URL("/feed?spotify=denied", req.url));
  }

  const id = process.env.SPOTIFY_CLIENT_ID!;
  const secret = process.env.SPOTIFY_CLIENT_SECRET!;
  const redirectUri = `${process.env.NEXT_PUBLIC_APP_URL}/api/spotify/callback`;
  const basic = Buffer.from(`${id}:${secret}`).toString("base64");

  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: redirectUri }),
  });

  const data = await res.json();
  if (!res.ok) return NextResponse.redirect(new URL("/feed?spotify=error", req.url));

  // Store tokens in cookies (httpOnly for security)
  const response = NextResponse.redirect(new URL("/feed?spotify=connected", req.url));
  response.cookies.set("spotify_access_token", data.access_token, { httpOnly: true, maxAge: data.expires_in, path: "/" });
  response.cookies.set("spotify_refresh_token", data.refresh_token, { httpOnly: true, maxAge: 60 * 60 * 24 * 30, path: "/" });
  return response;
}
