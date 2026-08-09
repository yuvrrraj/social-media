"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import { auth } from "@/lib/firebase";
import { DEFAULT_AVATAR } from "@/lib/constants";

export default function UserProfilePage() {
  const { username } = useParams<{ username: string }>();
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUid, setCurrentUid] = useState<string | null>(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followersCount, setFollowersCount] = useState(0);
  const [followLoading, setFollowLoading] = useState(false);
  const [listModal, setListModal] = useState<{ type: "followers" | "following"; users: any[] } | null>(null);
  const [listLoading, setListLoading] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [showBlockConfirm, setShowBlockConfirm] = useState(false);

  async function openList(type: "followers" | "following") {
    const ids = type === "followers" ? user?.followers : user?.following;
    if (!ids?.length) { setListModal({ type, users: [] }); return; }
    setListLoading(true);
    setListModal({ type, users: [] });
    const res = await fetch("/api/users/batch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids }),
    });
    const data = await res.json();
    setListModal({ type, users: data.users || [] });
    setListLoading(false);
  }

  useEffect(() => {
    const unsub = auth.onAuthStateChanged((u) => setCurrentUid(u?.uid || null));
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!username) return;
    fetch(`/api/users/${username}?by=username`)
      .then((r) => r.json())
      .then((data) => {
        setUser(data.user);
        setPosts(data.posts || []);
        setFollowersCount(data.user?.followers?.length || 0);
        setLoading(false);
      });
  }, [username]);

  useEffect(() => {
    if (!user || !currentUid) return;
    // check if current user is already following
    fetch(`/api/users/${currentUid}`)
      .then((r) => r.json())
      .then((data) => {
        const following = data.user?.following || [];
        setIsFollowing(following.some((id: string) => id === user._id?.toString()));
      });
  }, [user, currentUid]);

  async function handleFollow() {
    if (!currentUid || !user) return;
    setFollowLoading(true);
    const res = await fetch(`/api/users/${user.firebaseUid}/follow`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentUid }),
    });
    const data = await res.json();
    if (res.ok) {
      setIsFollowing(data.following);
      setFollowersCount(data.followers);
      setUser((u: any) => ({
        ...u,
        followers: data.following
          ? [...(u.followers || []), currentUid]
          : (u.followers || []).filter((id: string) => id !== currentUid),
      }));
    }
    setFollowLoading(false);
  }

  function handleMessage() {
    router.push(`/messages/${user.username}`);
  }

  if (loading) return <div className="flex items-center justify-center min-h-screen text-zinc-500">Loading...</div>;
  if (!user) return <div className="flex items-center justify-center min-h-screen text-zinc-500">User not found</div>;

  const isOwnProfile = currentUid && user.firebaseUid === currentUid;

  return (
    <div className="w-full">
      <div className="px-4 py-6">
        {/* Centered username header */}
        <div className="flex items-center justify-center gap-1.5 mb-4 relative">
          <h1 className="text-lg font-bold">{user.username}</h1>
          {user.isVerified && (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="#3b82f6"><path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
          )}
          {!isOwnProfile && (
            <div className="absolute right-0">
              <button onClick={() => setShowMenu((v) => !v)} className="text-white p-1">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="12" cy="19" r="1.5" /></svg>
              </button>
              {showMenu && (
                <div className="absolute right-0 top-8 bg-zinc-900 border border-zinc-700 rounded-xl shadow-xl z-50 w-52 overflow-hidden">
                  <button
                    onClick={() => {
                      setShowMenu(false);
                      const url = `${window.location.origin}/profile/${user.username}`;
                      if (navigator.share) {
                        navigator.share({ title: `@${user.username}`, url });
                      } else {
                        navigator.clipboard.writeText(url);
                        alert("Profile link copied!");
                      }
                    }}
                    className="w-full flex items-center gap-3 px-4 py-3 hover:bg-zinc-800 text-white text-sm"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" />
                      <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" /><line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                    </svg>
                    Share Profile
                  </button>
                  <div className="border-t border-zinc-800" />
                  <button
                    onClick={() => { setShowMenu(false); setShowBlockConfirm(true); }}
                    className="w-full flex items-center gap-3 px-4 py-3 hover:bg-zinc-800 text-red-500 text-sm"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10" /><line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
                    </svg>
                    {blocked ? "Unblock" : "Block"}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Avatar + name + stats */}
        <div className="flex items-center gap-4 mb-5">
          <Image
            src={user.avatar || DEFAULT_AVATAR}
            alt={user.username}
            width={80}
            height={80}
            className="rounded-full object-cover w-20 h-20 border-2 border-zinc-700 shrink-0"
          />
          <div className="flex-1">
            {user.name && <p className="text-sm font-semibold mb-2">{user.name}</p>}
            <div className="flex gap-4 text-center">
              <div className="flex-1">
                <p className="font-bold text-lg leading-tight">{posts.length}</p>
                <p className="text-zinc-400 text-sm">Posts</p>
              </div>
              <button className="flex-1" onClick={() => openList("followers")}>
                <p className="font-bold text-lg leading-tight">{followersCount}</p>
                <p className="text-zinc-400 text-sm">Followers</p>
              </button>
              <button className="flex-1" onClick={() => openList("following")}>
                <p className="font-bold text-lg leading-tight">{user.following?.length || 0}</p>
                <p className="text-zinc-400 text-sm">Following</p>
              </button>
            </div>
          </div>
        </div>

        {user.bio && <p className="text-zinc-300 text-sm mb-5">{user.bio}</p>}

        {/* Action buttons */}
        {!isOwnProfile && (
          <div className="flex gap-2 mb-6">
            <button
              onClick={handleFollow}
              disabled={followLoading}
              className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-colors disabled:opacity-50 ${
                isFollowing
                  ? "bg-zinc-800 border border-zinc-600 hover:bg-zinc-700 text-white"
                  : "bg-blue-600 hover:bg-blue-700 text-white"
              }`}
            >
              {followLoading ? "..." : isFollowing ? "Following" : "Follow"}
            </button>
            <button
              onClick={handleMessage}
              className="flex-1 py-2 rounded-lg text-sm font-semibold bg-zinc-800 border border-zinc-600 hover:bg-zinc-700 transition-colors"
            >
              Message
            </button>
          </div>
        )}

        {isOwnProfile && (
          <button
            onClick={() => router.push("/profile")}
            className="w-full py-2 mb-6 rounded-lg text-sm font-semibold bg-zinc-800 border border-zinc-600 hover:bg-zinc-700 transition-colors"
          >
            Edit Profile
          </button>
        )}
      </div>

      {/* Posts grid */}
      <div className="grid grid-cols-3 gap-0.5">
        {posts.map((post) =>
          post.mediaUrl ? (
            <div key={post._id} className="aspect-square relative">
              {post.mediaType === "video" ? (
                <video src={post.mediaUrl} className="w-full h-full object-cover" />
              ) : (
                <Image src={post.mediaUrl} alt="post" fill className="object-cover" />
              )}
            </div>
          ) : (
            <div key={post._id} className="aspect-square bg-zinc-900 flex items-center justify-center p-2">
              <p className="text-zinc-400 text-xs line-clamp-3 text-center">{post.caption}</p>
            </div>
          )
        )}
      </div>

      {posts.length === 0 && (
        <p className="text-zinc-600 text-center py-16 text-sm">No posts yet</p>
      )}

      {/* Close menu on outside click */}
      {showMenu && <div className="fixed inset-0 z-40" onClick={() => setShowMenu(false)} />}

      {/* Block confirm modal */}
      {showBlockConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70" onClick={() => setShowBlockConfirm(false)}>
          <div className="bg-zinc-900 rounded-2xl w-72 overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-5 text-center border-b border-zinc-800">
              <p className="font-semibold text-white">{blocked ? "Unblock" : "Block"} @{user.username}?</p>
              <p className="text-zinc-400 text-sm mt-1">
                {blocked ? "They will be able to see your profile again." : "They won't be able to see your posts or find your profile."}
              </p>
            </div>
            <button
              onClick={() => { setBlocked((b) => !b); setShowBlockConfirm(false); }}
              className="w-full py-3.5 text-red-500 font-semibold text-sm border-b border-zinc-800"
            >
              {blocked ? "Unblock" : "Block"}
            </button>
            <button onClick={() => setShowBlockConfirm(false)} className="w-full py-3.5 text-white text-sm">
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Followers / Following Modal */}
      {listModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60" onClick={() => setListModal(null)}>
          <div className="bg-zinc-900 w-full max-w-md rounded-t-2xl max-h-[70vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800">
              <h3 className="text-sm font-bold capitalize">{listModal.type}</h3>
              <button onClick={() => setListModal(null)} className="text-zinc-400 hover:text-white text-xl leading-none">✕</button>
            </div>
            <div className="overflow-y-auto flex-1">
              {listLoading ? (
                <div className="flex justify-center py-10"><div className="w-5 h-5 border-2 border-zinc-600 border-t-white rounded-full animate-spin" /></div>
              ) : listModal.users.length === 0 ? (
                <p className="text-zinc-500 text-sm text-center py-10">No {listModal.type} yet</p>
              ) : (
                listModal.users.map((u) => (
                  <button
                    key={u._id}
                    onClick={() => { setListModal(null); router.push(`/profile/${u.username}`); }}
                    className="w-full flex items-center gap-3 px-4 py-3 hover:bg-zinc-800 transition-colors"
                  >
                    <Image src={u.avatar || DEFAULT_AVATAR} alt={u.username} width={40} height={40} className="rounded-full object-cover w-10 h-10 shrink-0" />
                    <div className="text-left">
                      <p className="text-sm font-semibold">{u.username}</p>
                      {u.name && <p className="text-xs text-zinc-400">{u.name}</p>}
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
