"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { auth } from "@/lib/firebase";
import { DEFAULT_AVATAR } from "@/lib/constants";

const tabs = [
  {
    href: "/feed",
    icon: (active: boolean) => (
      <svg width="24" height="24" viewBox="0 0 24 24" fill={active ? "white" : "none"} stroke={active ? "white" : "#71717a"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5z" />
        <path d="M9 21V12h6v9" />
      </svg>
    ),
  },
  {
    href: "/search",
    icon: (active: boolean) => (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={active ? "white" : "#71717a"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="11" cy="11" r="8" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
      </svg>
    ),
  },
  {
    href: "/reels",
    icon: (active: boolean) => (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={active ? "white" : "#71717a"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="3" width="20" height="18" rx="3" />
        <polygon points="10 8 16 12 10 16 10 8" fill={active ? "white" : "#71717a"} stroke="none" />
      </svg>
    ),
  },
  {
    href: "/create",
    icon: (active: boolean) => (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={active ? "white" : "#71717a"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="3" />
        <line x1="12" y1="8" x2="12" y2="16" />
        <line x1="8" y1="12" x2="16" y2="12" />
      </svg>
    ),
  },

  {
    href: "/messages",
    icon: (active: boolean) => (
      <svg width="24" height="24" viewBox="0 0 24 24" fill={active ? "white" : "none"} stroke={active ? "white" : "#71717a"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
    ),
  },
];

export default function BottomNav() {
  const pathname = usePathname();
  const [avatar, setAvatar] = useState<string>(DEFAULT_AVATAR);
  const [unreadNotifs, setUnreadNotifs] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [firebaseUid, setFirebaseUid] = useState<string | null>(null);

  const [authed, setAuthed] = useState<boolean | null>(null);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (firebaseUser) => {
      setAuthed(!!firebaseUser);
      if (!firebaseUser) return;
      setFirebaseUid(firebaseUser.uid);
      try {
        const cached = sessionStorage.getItem("profile_user");
        if (cached) {
          const u = JSON.parse(cached);
          if (u?.avatar) { setAvatar(u.avatar); }
        }
      } catch {}
      const res = await fetch(`/api/users/${firebaseUser.uid}`);
      if (res.ok) {
        const data = await res.json();
        if (data.user?.avatar) setAvatar(data.user.avatar);
      }
    });
    return () => unsubscribe();
  }, []);

  // poll unread counts every 15s
  useEffect(() => {
    if (!firebaseUid) return;
    async function fetchCounts() {
      const [nRes, cRes] = await Promise.all([
        fetch(`/api/notifications?uid=${firebaseUid}&count=1`),
        fetch(`/api/conversations?uid=${firebaseUid}`),
      ]);
      if (nRes.ok) { const d = await nRes.json(); setUnreadNotifs(d.unread || 0); }
      if (cRes.ok) { const d = await cRes.json(); setUnreadMessages((d.conversations || []).reduce((a: number, c: any) => a + (c.unread || 0), 0)); }
    }
    fetchCounts();
    const interval = setInterval(fetchCounts, 15000);
    return () => clearInterval(interval);
  }, [firebaseUid]);

  // clear notif dot when on notifications page
  useEffect(() => {
    if (pathname === "/notifications") setUnreadNotifs(0); // keep state clear
    if (pathname === "/messages") setUnreadMessages(0);
  }, [pathname]);

  // Re-sync avatar when profile_user in sessionStorage changes (after edit)
  useEffect(() => {
    function syncAvatar() {
      try {
        const cached = sessionStorage.getItem("profile_user");
        if (cached) {
          const u = JSON.parse(cached);
          if (u?.avatar) setAvatar(u.avatar);
        }
      } catch {}
    }
    window.addEventListener("storage", syncAvatar);
    return () => window.removeEventListener("storage", syncAvatar);
  }, []);

  const profileActive = pathname === "/profile";

  // Hide on individual chat pages or when not logged in
  if (pathname.startsWith("/messages/")) return null;
  if (authed === null || !authed) return null;
  if (pathname.startsWith("/login") || pathname.startsWith("/register")) return null;

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-black border-t border-zinc-800 flex justify-around items-center h-14 z-40">
      {tabs.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link key={tab.href} href={tab.href} className="relative flex flex-col items-center gap-0.5 px-3 py-1">
            {tab.icon(active)}
            {tab.href === "/notifications" && unreadNotifs > 0 && (
              <span className="absolute top-0.5 right-1.5 w-2 h-2 bg-red-500 rounded-full" />
            )}
            {tab.href === "/messages" && unreadMessages > 0 && (
              <span className="absolute top-0.5 right-1.5 w-2 h-2 bg-red-500 rounded-full" />
            )}
          </Link>
        );
      })}
      {/* Profile tab with pfp */}
      <Link href="/profile" className="flex flex-col items-center gap-0.5 px-3 py-1">
        <div className={`w-7 h-7 rounded-full overflow-hidden ${profileActive ? "ring-2 ring-white" : "ring-1 ring-zinc-600"}`}>
          <Image src={avatar} alt="profile" width={28} height={28} className="w-full h-full object-cover" />
        </div>
      </Link>
    </nav>
  );
}
