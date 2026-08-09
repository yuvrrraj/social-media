"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { auth } from "@/lib/firebase";
import { useRouter } from "next/navigation";
import {
  signOut,
  updatePassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
  verifyBeforeUpdateEmail,
  deleteUser,
} from "firebase/auth";
import { DEFAULT_AVATAR } from "@/lib/constants";
import ShareSheet from "@/components/ShareSheet";

export default function ProfilePage() {
  const [user, setUser] = useState<any>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const router = useRouter();

  // edit form state
  const [username, setUsername] = useState("");
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [email, setEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  // OTP state
  const [otpStep, setOtpStep] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);

  // TOTP state
  const [totpEnabled, setTotpEnabled] = useState(false);
  const [totpStep, setTotpStep] = useState<"idle" | "setup" | "disable">("idle");
  const [totpQr, setTotpQr] = useState("");
  const [totpToken, setTotpToken] = useState("");
  const [totpLoading, setTotpLoading] = useState(false);
  const [totpError, setTotpError] = useState("");

  // delete account state
  const [deleteStep, setDeleteStep] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  // followers/following modal
  const [listModal, setListModal] = useState<{ type: "followers" | "following"; users: any[] } | null>(null);
  const [listLoading, setListLoading] = useState(false);

  // post/reel actions
  const [postMenu, setPostMenu] = useState<any | null>(null);
  const [postActing, setPostActing] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [reels, setReels] = useState<any[]>([]);
  const [reelMenu, setReelMenu] = useState<any | null>(null);
  const [reelActing, setReelActing] = useState(false);
  const [profileTab, setProfileTab] = useState<"posts" | "reels" | "reposts">("posts");
  const [repostedReels, setRepostedReels] = useState<any[]>([]);

  const [showShare, setShowShare] = useState(false);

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

  // account centre
  const [accountCentreOpen, setAccountCentreOpen] = useState(false);
  const [acSection, setAcSection] = useState<"menu" | "email" | "password" | "2fa" | "deactivate" | "delete" | "blocked" | "archive" | "saved">("menu");
  const [banDays, setBanDays] = useState(7);
  const [banLoading, setBanLoading] = useState(false);
  const [banError, setBanError] = useState("");
  const [banSuccess, setBanSuccess] = useState(false);
  const [newPasswordAc, setNewPasswordAc] = useState("");
  const [confirmPasswordAc, setConfirmPasswordAc] = useState("");
  const [currentPasswordAc, setCurrentPasswordAc] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const [blockedUsers, setBlockedUsers] = useState<any[]>([]);
  const [blockedLoading, setBlockedLoading] = useState(false);
  const [savedCollections, setSavedCollections] = useState<any[]>([]);
  const [savedLoading, setSavedLoading] = useState(false);
  const [savedTab, setSavedTab] = useState<"posts" | "reels">("posts");

  useEffect(() => {
    // Load cache instantly
    try {
      const cu = sessionStorage.getItem("profile_user");
      const cp = sessionStorage.getItem("profile_posts");
      if (cu) { const u = JSON.parse(cu); setUser(u); setTotpEnabled(u?.totpEnabled || false); }
      if (cp) setPosts(JSON.parse(cp));
    } catch {}

    const unsubscribe = auth.onAuthStateChanged(async (firebaseUser) => {
      if (!firebaseUser) return router.push("/login");
      const [userRes, reelsRes, repostsRes] = await Promise.all([
        fetch(`/api/users/${firebaseUser.uid}`),
        fetch(`/api/reels?uid=${firebaseUser.uid}`),
        fetch(`/api/reels?uid=${firebaseUser.uid}&reposts=1`),
      ]);
      if (userRes.ok) {
        const data = await userRes.json();
        setUser(data.user);
        setTotpEnabled(data.user?.totpEnabled || false);
        setPosts(data.posts || []);
        try {
          sessionStorage.setItem("profile_user", JSON.stringify(data.user));
          sessionStorage.setItem("profile_posts", JSON.stringify(data.posts || []));
        } catch {}
      }
      if (reelsRes.ok) {
        const rd = await reelsRes.json();
        setReels(rd.reels || []);
      }
      if (repostsRes.ok) {
        const rd = await repostsRes.json();
        setRepostedReels(rd.reels || []);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [router]);

  function openEdit() {
    setUsername(user?.username || "");
    setName(user?.name || "");
    setBio(user?.bio || "");
    setEmail(auth.currentUser?.email || "");
    setNewPassword("");
    setCurrentPassword("");
    setAvatarFile(null);
    setAvatarPreview(null);
    setEditError("");
    setOtpStep(false);
    setOtpCode("");
    setOtpVerified(false);
    setTotpStep("idle");
    setTotpQr("");
    setTotpToken("");
    setTotpError("");
    setDeleteStep(false);
    setDeletePassword("");
    setDeleteError("");
    setEditOpen(true);
  }

  function openAccountCentre() {
    setEmail(auth.currentUser?.email || "");
    setCurrentPassword("");
    setOtpStep(false);
    setOtpCode("");
    setOtpVerified(false);
    setEditError("");
    setAcSection("menu");
    setPasswordError("");
    setPasswordSuccess(false);
    setCurrentPasswordAc("");
    setNewPasswordAc("");
    setConfirmPasswordAc("");
    setAccountCentreOpen(true);
  }

  function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setAvatarFile(f);
    setAvatarPreview(URL.createObjectURL(f));
  }

  const emailChanged = email !== auth.currentUser?.email;

  async function sendOtp() {
    if (!currentPassword) { setEditError("Enter your current password first"); return; }
    setOtpSending(true);
    setEditError("");
    try {
      // re-auth first to confirm password
      const credential = EmailAuthProvider.credential(auth.currentUser!.email!, currentPassword);
      await reauthenticateWithCredential(auth.currentUser!, credential);

      const res = await fetch("/api/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: auth.currentUser!.email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send OTP");
      setOtpStep(true);
    } catch (err: any) {
      setEditError(err.message || "Failed to send OTP");
    } finally {
      setOtpSending(false);
    }
  }

  async function verifyOtp() {
    setEditError("");
    const res = await fetch("/api/otp/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: auth.currentUser!.email, otp: otpCode }),
    });
    const data = await res.json();
    if (!res.ok) { setEditError(data.error || "Invalid OTP"); return; }
    setOtpVerified(true);
    setOtpStep(false);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!auth.currentUser) return;

    // If email is being changed, require OTP verification
    if (emailChanged && !otpVerified) {
      setEditError("Please verify your identity with the OTP sent to your current email before changing email.");
      return;
    }

    setSaving(true);
    setEditError("");

    try {
      let avatarUrl = user?.avatar || "";

      if (avatarFile) {
        const formData = new FormData();
        formData.append("file", avatarFile);
        formData.append("upload_preset", "social_media");
        formData.append("folder", "avatars");
        const res = await fetch(
          `https://api.cloudinary.com/v1_1/${process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME}/image/upload`,
          { method: "POST", body: formData }
        );
        const data = await res.json();
        if (!data.secure_url) throw new Error("Avatar upload failed");
        avatarUrl = data.secure_url;
      }

      // re-auth for password change (if not already done via OTP flow)
      if (newPassword && currentPassword && !emailChanged) {
        const credential = EmailAuthProvider.credential(auth.currentUser.email!, currentPassword);
        await reauthenticateWithCredential(auth.currentUser, credential);
      }

      if (newPassword) {
        if (!currentPassword) throw new Error("Enter current password to set a new one");
        if (!emailChanged) {
          const credential = EmailAuthProvider.credential(auth.currentUser.email!, currentPassword);
          await reauthenticateWithCredential(auth.currentUser, credential);
        }
        await updatePassword(auth.currentUser, newPassword);
      }

      // Update MongoDB first (always safe)
      const res = await fetch(`/api/users/${auth.currentUser.uid}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, name, bio, email: emailChanged ? email : undefined, avatar: avatarUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update profile");

      if (emailChanged) {
        // Send verification to new email — Firebase updates the email after user clicks the link
        await verifyBeforeUpdateEmail(auth.currentUser, email);
        // Sign out so old email session is invalidated; user must log in with new email after verifying
        try { sessionStorage.removeItem("profile_user"); sessionStorage.removeItem("profile_posts"); } catch {}
        await signOut(auth);
        router.push("/login?msg=verify-email");
        return;
      }

      setUser(data.user);
      try { sessionStorage.setItem("profile_user", JSON.stringify(data.user)); } catch {}
      setEditOpen(false);
    } catch (err: any) {
      setEditError(err.message || "Something went wrong");
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    await signOut(auth);
    router.push("/login");
  }

  async function deletePost(post: any) {
    setPostActing(true);
    await fetch(`/api/posts/${post._id}`, { method: "DELETE" });
    setPosts((p) => p.filter((x) => x._id !== post._id));
    setPostMenu(null);
    setPostActing(false);
  }

  async function archivePost(post: any) {
    setPostActing(true);
    await fetch(`/api/posts/${post._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isArchived: true }),
    });
    setPosts((p) => p.filter((x) => x._id !== post._id));
    setPostMenu(null);
    setPostActing(false);
  }

  async function deleteReel(reel: any) {
    setReelActing(true);
    await fetch(`/api/reels/${reel._id}`, { method: "DELETE" });
    setReels((r) => r.filter((x) => x._id !== reel._id));
    setReelMenu(null);
    setReelActing(false);
  }

  async function archiveReel(reel: any) {
    setReelActing(true);
    await fetch(`/api/reels/${reel._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isArchived: true }),
    });
    setReels((r) => r.filter((x) => x._id !== reel._id));
    setReelMenu(null);
    setReelActing(false);
  }

  async function handleDeleteAccount() {
    if (!auth.currentUser) return;
    setDeleteLoading(true);
    setDeleteError("");
    try {
      // re-auth required before deletion
      const credential = EmailAuthProvider.credential(auth.currentUser.email!, deletePassword);
      await reauthenticateWithCredential(auth.currentUser, credential);
      // delete from MongoDB first
      await fetch(`/api/users/${auth.currentUser.uid}`, { method: "DELETE" });
      // delete from Firebase Auth
      await deleteUser(auth.currentUser);
      try { sessionStorage.clear(); } catch {}
      router.push("/login");
    } catch (err: any) {
      setDeleteError(err.message.replace("Firebase: ", "").replace(/ \(auth\/.*\)\.?/, ""));
    } finally {
      setDeleteLoading(false);
    }
  }

  if (loading && !user)
    return (
      <div className="w-full px-4 py-6 animate-pulse">
        <div className="flex justify-end mb-2"><div className="w-16 h-7 bg-zinc-800 rounded" /></div>
        <div className="flex items-center gap-6 mb-4">
          <div className="w-20 h-20 rounded-full bg-zinc-800 shrink-0" />
          <div className="flex gap-6 flex-1">
            {[...Array(3)].map((_, i) => <div key={i} className="flex-1 h-10 bg-zinc-800 rounded" />)}
          </div>
        </div>
        <div className="space-y-2 mb-4">
          <div className="w-32 h-4 bg-zinc-800 rounded" />
          <div className="w-24 h-3 bg-zinc-800 rounded" />
          <div className="w-48 h-3 bg-zinc-800 rounded" />
        </div>
        <div className="w-full h-8 bg-zinc-800 rounded-lg mb-6" />
        <div className="grid grid-cols-3 gap-0.5">
          {[...Array(6)].map((_, i) => <div key={i} className="aspect-square bg-zinc-800" />)}
        </div>
      </div>
    );

  return (
    <>
    <div className="w-full">
      <div className="px-4 pt-4 pb-2">
        {/* Top bar: username centered + logout */}
        <div className="flex items-center justify-between mb-4">
          <div className="w-8" />
          <h1 className="text-lg font-bold text-center">{user?.username || auth.currentUser?.email}</h1>
          <button
            onClick={handleLogout}
            className="text-zinc-400 hover:text-white"
            title="Logout"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </button>
        </div>

        {/* PFP + stats row */}
        <div className="flex items-center gap-6 mb-3">
          <Image
            src={user?.avatar || DEFAULT_AVATAR}
            alt={user?.username || "profile"}
            width={80}
            height={80}
            className="rounded-full object-cover w-20 h-20 border-2 border-zinc-700 shrink-0"
          />
          <div className="flex-1">
            {user?.name && <p className="text-sm font-semibold mb-2">{user.name}</p>}
            <div className="flex gap-4 text-center">
              <div className="flex-1">
                <p className="font-bold text-lg leading-tight">{profileTab === "reels" ? reels.length : posts.length}</p>
                <p className="text-zinc-400 text-xs">{profileTab === "reels" ? "Reels" : "Posts"}</p>
              </div>
              <button className="flex-1" onClick={() => openList("followers")}>
                <p className="font-bold text-lg leading-tight">{user?.followers?.length || 0}</p>
                <p className="text-zinc-400 text-xs">Followers</p>
              </button>
              <button className="flex-1" onClick={() => openList("following")}>
                <p className="font-bold text-lg leading-tight">{user?.following?.length || 0}</p>
                <p className="text-zinc-400 text-xs">Following</p>
              </button>
            </div>
          </div>
        </div>

        {/* Bio */}
        <div className="mb-3">
          {user?.bio && <p className="text-zinc-300 text-sm">{user.bio}</p>}
        </div>

        {/* Edit Profile button */}
        <div className="flex gap-2 mb-4">
          <button
            onClick={openEdit}
            className="flex-1 py-1.5 text-sm font-semibold border border-zinc-600 rounded-lg hover:bg-zinc-800 transition-colors"
          >
            Edit Profile
          </button>
          <button
            onClick={() => setShowShare(true)}
            className="py-1.5 px-3 text-sm font-semibold border border-zinc-600 rounded-lg hover:bg-zinc-800 transition-colors"
            title="Share Profile"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" />
              <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" /><line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
            </svg>
          </button>
          <button
            onClick={() => router.push("/archive")}
            className="py-1.5 px-3 text-sm font-semibold border border-zinc-600 rounded-lg hover:bg-zinc-800 transition-colors"
            title="Archive"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="21 8 21 21 3 21 3 8" /><rect x="1" y="3" width="22" height="5" /><line x1="10" y1="12" x2="14" y2="12" /></svg>
          </button>
        </div>
      </div>

      {/* Posts / Reels / Reposts tabs */}
      <div className="flex border-b border-zinc-800">
        <button
          onClick={() => setProfileTab("posts")}
          className={`flex-1 flex items-center justify-center py-3 transition-colors border-b-2 ${profileTab === "posts" ? "border-white text-white" : "border-transparent text-zinc-500"}`}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" />
            <rect x="3" y="14" width="7" height="7" /><rect x="14" y="14" width="7" height="7" />
          </svg>
        </button>
        <button
          onClick={() => setProfileTab("reels")}
          className={`flex-1 flex items-center justify-center py-3 transition-colors border-b-2 ${profileTab === "reels" ? "border-white text-white" : "border-transparent text-zinc-500"}`}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2" y="3" width="20" height="18" rx="3" />
            <polygon points="10 8 16 12 10 16 10 8" fill="currentColor" stroke="none" />
          </svg>
        </button>
        <button
          onClick={() => setProfileTab("reposts")}
          className={`flex-1 flex items-center justify-center py-3 transition-colors border-b-2 ${profileTab === "reposts" ? "border-white text-white" : "border-transparent text-zinc-500"}`}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17 1l4 4-4 4" /><path d="M3 11V9a4 4 0 0 1 4-4h14" />
            <path d="M7 23l-4-4 4-4" /><path d="M21 13v2a4 4 0 0 1-4 4H3" />
          </svg>
        </button>
      </div>

      {/* Posts grid */}
      {profileTab === "posts" && (
      <div className="grid grid-cols-3 gap-0.5">
        {posts.map((post) =>
          post.mediaUrl ? (
            <div key={post._id} className="aspect-square relative group cursor-pointer" onClick={() => router.push(`/posts/${post._id}`)}
            >
              {post.mediaType === "video" ? (
                <video src={post.mediaUrl} className="w-full h-full object-cover" />
              ) : (
                <Image src={post.mediaUrl} alt="post" fill className="object-cover" />
              )}
              {/* multi-image indicator */}
              {post.mediaItems?.length > 1 && (
                <div className="absolute top-1.5 right-1.5 pointer-events-none">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="white"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
                </div>
              )}
              <button
                onClick={(e) => { e.stopPropagation(); setPostMenu(post); }}
                className="absolute top-1 right-1 bg-black/50 rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="white"><circle cx="12" cy="5" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="12" cy="19" r="1.5" /></svg>
              </button>
            </div>
          ) : (
            <div key={post._id} className="aspect-square bg-zinc-900 flex items-center justify-center p-2 relative group cursor-pointer" onClick={() => router.push(`/posts/${post._id}`)}>
              <p className="text-zinc-400 text-xs line-clamp-3 text-center">{post.caption}</p>
              <button
                onClick={(e) => { e.stopPropagation(); setPostMenu(post); }}
                className="absolute top-1 right-1 bg-black/50 rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="white"><circle cx="12" cy="5" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="12" cy="19" r="1.5" /></svg>
              </button>
            </div>
          )
        )}
      </div>
      )}

      {/* Reels grid */}
      {profileTab === "reels" && (
      <div className="grid grid-cols-3 gap-0.5">
        {reels.map((reel) => (
          <div key={reel._id} className="aspect-square relative group cursor-pointer" onClick={() => router.push(`/reels?id=${reel._id}`)}>
            <video src={reel.videoUrl} poster={reel.thumbnailUrl} className="w-full h-full object-cover" />
            <div className="absolute top-1 left-1 pointer-events-none">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="white"><path d="M15 10l4.553-2.277A1 1 0 0 1 21 8.618v6.764a1 1 0 0 1-1.447.894L15 14M3 8a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8z" /></svg>
            </div>
            <button
              onClick={(e) => { e.stopPropagation(); setReelMenu(reel); }}
              className="absolute top-1 right-1 bg-black/50 rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="white"><circle cx="12" cy="5" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="12" cy="19" r="1.5" /></svg>
            </button>
          </div>
        ))}
      </div>
      )}

      {profileTab === "posts" && posts.length === 0 && (
        <p className="text-zinc-600 text-center py-16 text-sm">No posts yet</p>
      )}
      {profileTab === "reels" && reels.length === 0 && (
        <p className="text-zinc-600 text-center py-16 text-sm">No reels yet</p>
      )}

      {/* Reposts grid */}
      {profileTab === "reposts" && (
        <div className="grid grid-cols-3 gap-0.5">
          {repostedReels.map((reel) => (
            <div key={reel._id} className="aspect-square relative group cursor-pointer" onClick={() => router.push(`/reels?id=${reel._id}`)}>
              <video src={reel.videoUrl} poster={reel.thumbnailUrl} className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-black/20" />
              {/* Repost badge */}
              <div className="absolute top-1 left-1 bg-green-500/80 rounded-full px-1.5 py-0.5 flex items-center gap-0.5">
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M17 1l4 4-4 4" /><path d="M3 11V9a4 4 0 0 1 4-4h14" /><path d="M7 23l-4-4 4-4" /><path d="M21 13v2a4 4 0 0 1-4 4H3" /></svg>
              </div>
              {/* Original author */}
              <div className="absolute bottom-1 left-1 right-1">
                <p className="text-white text-xs font-semibold drop-shadow truncate">@{reel.user?.username}</p>
              </div>
            </div>
          ))}
        </div>
      )}
      {profileTab === "reposts" && repostedReels.length === 0 && (
        <p className="text-zinc-600 text-center py-16 text-sm">No reposts yet</p>
      )}

      {/* Post action sheet */}
      {postMenu && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60" onClick={() => setPostMenu(null)}>
          <div className="bg-zinc-900 w-full max-w-md rounded-t-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <p className="text-center text-sm font-semibold py-3 border-b border-zinc-800">Post Options</p>
            <button
              onClick={() => archivePost(postMenu)}
              disabled={postActing}
              className="w-full flex items-center gap-3 px-4 py-4 hover:bg-zinc-800 border-b border-zinc-800 text-white text-sm"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="21 8 21 21 3 21 3 8" /><rect x="1" y="3" width="22" height="5" /><line x1="10" y1="12" x2="14" y2="12" /></svg>
              Archive
            </button>
            <button
              onClick={() => deletePost(postMenu)}
              disabled={postActing}
              className="w-full flex items-center gap-3 px-4 py-4 hover:bg-zinc-800 text-red-500 text-sm"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6M14 11v6" /><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /></svg>
              Delete
            </button>
            <button onClick={() => setPostMenu(null)} className="w-full py-4 text-zinc-400 text-sm border-t border-zinc-800">Cancel</button>
          </div>
        </div>
      )}

      {/* Reel action sheet */}
      {reelMenu && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60" onClick={() => setReelMenu(null)}>
          <div className="bg-zinc-900 w-full max-w-md rounded-t-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <p className="text-center text-sm font-semibold py-3 border-b border-zinc-800">Reel Options</p>
            <button
              onClick={() => archiveReel(reelMenu)}
              disabled={reelActing}
              className="w-full flex items-center gap-3 px-4 py-4 hover:bg-zinc-800 border-b border-zinc-800 text-white text-sm"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="21 8 21 21 3 21 3 8" /><rect x="1" y="3" width="22" height="5" /><line x1="10" y1="12" x2="14" y2="12" /></svg>
              Archive
            </button>
            <button
              onClick={() => deleteReel(reelMenu)}
              disabled={reelActing}
              className="w-full flex items-center gap-3 px-4 py-4 hover:bg-zinc-800 text-red-500 text-sm"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6M14 11v6" /><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /></svg>
              Delete
            </button>
            <button onClick={() => setReelMenu(null)} className="w-full py-4 text-zinc-400 text-sm border-t border-zinc-800">Cancel</button>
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

      {/* Edit Profile Modal */}
      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
          <div className="bg-zinc-900 rounded-2xl w-full max-w-md p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Edit Profile</h2>
              <button onClick={() => setEditOpen(false)} className="text-zinc-400 hover:text-white text-xl leading-none">✕</button>
            </div>

            {/* OTP verification step */}
            {otpStep ? (
              <div className="space-y-4">
                <p className="text-sm text-zinc-300">
                  A 6-digit code was sent to <span className="text-white font-medium">{auth.currentUser?.email}</span>. Enter it below to confirm your identity.
                </p>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                  className="w-full px-3 py-2 bg-zinc-800 rounded-lg border border-zinc-700 text-sm text-center tracking-widest text-lg focus:outline-none focus:border-zinc-500"
                  placeholder="000000"
                />
                {editError && <p className="text-red-500 text-sm">{editError}</p>}
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => { setOtpStep(false); setEditError(""); }}
                    className="flex-1 py-2.5 rounded-xl border border-zinc-700 text-sm hover:bg-zinc-800"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={verifyOtp}
                    disabled={otpCode.length !== 6}
                    className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-sm font-semibold disabled:opacity-40"
                  >
                    Verify Code
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSave} className="space-y-4">
                {/* Avatar */}
                <div className="flex flex-col items-center gap-2">
                  <div
                    onClick={() => fileRef.current?.click()}
                    className="relative cursor-pointer group"
                  >
                    <Image
                      src={avatarPreview || user?.avatar || DEFAULT_AVATAR}
                      alt="avatar"
                      width={80}
                      height={80}
                      className="rounded-full object-cover w-20 h-20 border-2 border-zinc-700"
                    />
                    <div className="absolute inset-0 rounded-full bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <span className="text-xs text-white">Change</span>
                    </div>
                  </div>
                  <input ref={fileRef} type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />
                  <p className="text-xs text-zinc-500">Tap photo to change</p>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="text-xs text-zinc-400 mb-1 block">Username</label>
                    <input
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="w-full px-3 py-2 bg-zinc-800 rounded-lg border border-zinc-700 text-sm focus:outline-none focus:border-zinc-500"
                      placeholder="username"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-zinc-400 mb-1 block">Name</label>
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3 py-2 bg-zinc-800 rounded-lg border border-zinc-700 text-sm focus:outline-none focus:border-zinc-500"
                      placeholder="Full name"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-zinc-400 mb-1 block">Bio</label>
                    <textarea
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      rows={2}
                      className="w-full px-3 py-2 bg-zinc-800 rounded-lg border border-zinc-700 text-sm focus:outline-none focus:border-zinc-500 resize-none"
                      placeholder="Bio"
                    />
                  </div>
                </div>

                {editError && <p className="text-red-500 text-sm">{editError}</p>}

                <div className="flex gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setEditOpen(false)}
                    className="flex-1 py-2.5 rounded-xl border border-zinc-700 text-sm hover:bg-zinc-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-sm font-semibold disabled:opacity-40"
                  >
                    {saving ? "Saving..." : "Save"}
                  </button>
                </div>

                <hr className="border-zinc-700" />

                <div className="text-center space-y-2">
                  <p className="text-xs text-zinc-500">Manage your account security, email, password and more</p>
                  <button
                    type="button"
                    onClick={() => { setEditOpen(false); openAccountCentre(); }}
                    className="text-blue-400 hover:text-blue-300 text-sm font-semibold transition-colors"
                  >
                    Account Centre
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
      {/* Account Centre — full screen section */}
      {accountCentreOpen && (
        <div className="fixed inset-0 z-50 bg-black overflow-y-auto">
          {/* Header */}
          <div className="flex items-center gap-3 px-4 py-4 border-b border-zinc-800">
            <button
              onClick={() => {
                if (acSection !== "menu") {
                  setAcSection("menu");
                  setOtpStep(false);
                  setOtpVerified(false);
                  setEditError("");
                  setEmail(auth.currentUser?.email || "");
                  setCurrentPassword("");
                  setPasswordError("");
                  setPasswordSuccess(false);
                  setCurrentPasswordAc("");
                  setNewPasswordAc("");
                  setConfirmPasswordAc("");
                  setTotpStep("idle");
                  setTotpQr("");
                  setTotpToken("");
                  setTotpError("");
                  setBanDays(7);
                  setBanError("");
                  setBanSuccess(false);
                  setDeleteStep(false);
                  setDeletePassword("");
                  setDeleteError("");
                } else {
                  setAccountCentreOpen(false);
                }
              }}
              className="text-white"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 12H5" /><path d="M12 19l-7-7 7-7" />
              </svg>
            </button>
            <h2 className="text-base font-bold">
              {acSection === "menu" ? "Account Centre" : acSection === "email" ? "Change Email" : acSection === "password" ? "Change Password" : acSection === "2fa" ? "Two-Step Verification" : acSection === "deactivate" ? "Deactivate Account" : acSection === "blocked" ? "Blocked Users" : acSection === "archive" ? "Archive" : "Delete Account"}
            </h2>
          </div>

          {/* Menu */}
          {acSection === "menu" && (
            <div className="px-4 py-3">
              <button
                onClick={() => { setAcSection("email"); setEditError(""); }}
                className="w-full flex items-center justify-between py-4 border-b border-zinc-800 text-left"
              >
                <div>
                  <p className="text-sm font-medium">Change Email</p>
                  <p className="text-xs text-zinc-500 mt-0.5">{auth.currentUser?.email}</p>
                </div>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#71717a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 18l6-6-6-6" />
                </svg>
              </button>
              <button
                onClick={() => { setAcSection("password"); setPasswordError(""); setPasswordSuccess(false); setCurrentPasswordAc(""); setNewPasswordAc(""); setConfirmPasswordAc(""); }}
                className="w-full flex items-center justify-between py-4 border-b border-zinc-800 text-left"
              >
                <div>
                  <p className="text-sm font-medium">Change Password</p>
                  <p className="text-xs text-zinc-500 mt-0.5">Update your account password</p>
                </div>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#71717a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 18l6-6-6-6" />
                </svg>
              </button>
              <button
                onClick={() => { setAcSection("2fa"); setTotpStep("idle"); setTotpQr(""); setTotpToken(""); setTotpError(""); }}
                className="w-full flex items-center justify-between py-4 border-b border-zinc-800 text-left"
              >
                <div>
                  <p className="text-sm font-medium">Two-Step Verification</p>
                  <p className="text-xs mt-0.5">
                    {totpEnabled
                      ? <span className="text-green-400">Enabled</span>
                      : <span className="text-zinc-500">Not enabled</span>}
                  </p>
                </div>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#71717a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 18l6-6-6-6" />
                </svg>
              </button>
              <button
                onClick={() => { setAcSection("deactivate"); setBanDays(7); setBanError(""); setBanSuccess(false); }}
                className="w-full flex items-center justify-between py-4 border-b border-zinc-800 text-left"
              >
                <div>
                  <p className="text-sm font-medium text-yellow-400">Deactivate Account</p>
                  <p className="text-xs text-zinc-500 mt-0.5">Temporarily disable your account</p>
                </div>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#71717a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 18l6-6-6-6" />
                </svg>
              </button>
              <button
                onClick={() => { setAcSection("delete"); setDeletePassword(""); setDeleteError(""); setDeleteStep(false); }}
                className="w-full flex items-center justify-between py-4 border-b border-zinc-800 text-left"
              >
                <div>
                  <p className="text-sm font-medium text-red-400">Delete Account</p>
                  <p className="text-xs text-zinc-500 mt-0.5">Permanently delete your account and all data</p>
                </div>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#71717a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 18l6-6-6-6" />
                </svg>
              </button>
              <button
                onClick={async () => {
                  setAcSection("blocked");
                  setBlockedLoading(true);
                  const res = await fetch(`/api/users/${auth.currentUser!.uid}/block`);
                  if (res.ok) { const d = await res.json(); setBlockedUsers(d.blockedUsers || []); }
                  setBlockedLoading(false);
                }}
                className="w-full flex items-center justify-between py-4 border-b border-zinc-800 text-left"
              >
                <div>
                  <p className="text-sm font-medium">Blocked Users</p>
                  <p className="text-xs text-zinc-500 mt-0.5">Manage users you&apos;ve blocked</p>
                </div>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#71717a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 18l6-6-6-6" />
                </svg>
              </button>
              <button
                onClick={() => { setAccountCentreOpen(false); router.push("/archive"); }}
                className="w-full flex items-center justify-between py-4 border-b border-zinc-800 text-left"
              >
                <div>
                  <p className="text-sm font-medium">Archive</p>
                  <p className="text-xs text-zinc-500 mt-0.5">View your archived posts and reels</p>
                </div>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#71717a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 18l6-6-6-6" />
                </svg>
              </button>
              <button
                onClick={async () => {
                  setAcSection("saved");
                  setSavedLoading(true);
                  const res = await fetch(`/api/users/${auth.currentUser!.uid}/saved`);
                  if (res.ok) { const d = await res.json(); setSavedCollections(d.collections || []); }
                  setSavedLoading(false);
                }}
                className="w-full flex items-center justify-between py-4 border-b border-zinc-800 text-left"
              >
                <div>
                  <p className="text-sm font-medium">Saved</p>
                  <p className="text-xs text-zinc-500 mt-0.5">View your saved posts and reels</p>
                </div>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#71717a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 18l6-6-6-6" />
                </svg>
              </button>
            </div>
          )}

          {/* Blocked Users section */}
          {acSection === "blocked" && (
            <div className="px-4 py-4">
              {blockedLoading ? (
                <div className="flex justify-center py-10"><div className="w-5 h-5 border-2 border-zinc-600 border-t-white rounded-full animate-spin" /></div>
              ) : blockedUsers.length === 0 ? (
                <p className="text-zinc-500 text-sm text-center py-10">You haven&apos;t blocked anyone</p>
              ) : (
                blockedUsers.map((u: any) => (
                  <div key={u._id} className="flex items-center gap-3 py-3 border-b border-zinc-800">
                    <Image src={u.avatar || DEFAULT_AVATAR} alt={u.username} width={40} height={40} className="rounded-full object-cover w-10 h-10 shrink-0" />
                    <div className="flex-1">
                      <p className="text-sm font-semibold">{u.username}</p>
                      {u.name && <p className="text-xs text-zinc-400">{u.name}</p>}
                    </div>
                    <button
                      onClick={async () => {
                        await fetch(`/api/users/${auth.currentUser!.uid}/block`, {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ targetUid: u.firebaseUid || u._id }),
                        });
                        setBlockedUsers((prev) => prev.filter((x: any) => x._id !== u._id));
                      }}
                      className="text-xs text-blue-400 hover:text-blue-300 font-semibold px-3 py-1.5 border border-blue-400/30 rounded-lg"
                    >
                      Unblock
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Two-Step Verification section */}
          {acSection === "2fa" && (
            <div className="px-4 py-6 space-y-5">
              {totpStep === "idle" && (
                <>
                  <div className="flex items-center gap-3 p-4 bg-zinc-900 rounded-xl border border-zinc-800">
                    <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${totpEnabled ? "bg-green-400" : "bg-zinc-600"}`} />
                    <div>
                      <p className="text-sm font-medium">{totpEnabled ? "Two-step verification is on" : "Two-step verification is off"}</p>
                      <p className="text-xs text-zinc-500 mt-0.5">{totpEnabled ? "Your account is protected with an authenticator app" : "Add an extra layer of security to your account"}</p>
                    </div>
                  </div>
                  {!totpEnabled ? (
                    <button
                      onClick={async () => {
                        setTotpLoading(true); setTotpError("");
                        try {
                          const res = await fetch("/api/totp/setup", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ uid: auth.currentUser!.uid }),
                          });
                          const data = await res.json();
                          if (!res.ok) throw new Error(data.error);
                          setTotpQr(data.qrDataUrl);
                          setTotpStep("setup");
                        } catch (err: any) { setTotpError(err.message); }
                        finally { setTotpLoading(false); }
                      }}
                      disabled={totpLoading}
                      className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-sm font-semibold disabled:opacity-40 transition-colors"
                    >
                      {totpLoading ? "Setting up..." : "Set Up Authenticator App"}
                    </button>
                  ) : (
                    <button
                      onClick={() => { setTotpStep("disable"); setTotpToken(""); setTotpError(""); }}
                      className="w-full py-3 rounded-xl bg-red-600/20 hover:bg-red-600/30 border border-red-600/40 text-red-400 text-sm font-semibold transition-colors"
                    >
                      Disable Two-Step Verification
                    </button>
                  )}
                  {totpError && <p className="text-red-500 text-sm">{totpError}</p>}
                </>
              )}

              {totpStep === "setup" && (
                <div className="space-y-5">
                  <div className="space-y-1">
                    <p className="text-sm font-medium">Scan with your authenticator app</p>
                    <p className="text-xs text-zinc-400">Use Google Authenticator, Authy, or any TOTP app to scan this QR code.</p>
                  </div>
                  {totpQr && (
                    <div className="flex justify-center">
                      <img src={totpQr} alt="TOTP QR" className="w-48 h-48 rounded-xl border border-zinc-700" />
                    </div>
                  )}
                  <div className="space-y-2">
                    <label className="text-xs text-zinc-400">Enter the 6-digit code from your app to confirm</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={totpToken}
                      onChange={(e) => { setTotpToken(e.target.value.replace(/\D/g, "")); setTotpError(""); }}
                      className="w-full px-3 py-3 bg-zinc-900 rounded-xl border border-zinc-700 text-center tracking-[0.5em] text-lg font-bold focus:outline-none focus:border-zinc-500"
                      placeholder="000000"
                    />
                  </div>
                  {totpError && <p className="text-red-500 text-sm">{totpError}</p>}
                  <button
                    disabled={totpToken.length !== 6 || totpLoading}
                    onClick={async () => {
                      setTotpLoading(true); setTotpError("");
                      try {
                        const res = await fetch("/api/totp/verify", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ uid: auth.currentUser!.uid, token: totpToken }),
                        });
                        const data = await res.json();
                        if (!res.ok) throw new Error(data.error);
                        setTotpEnabled(true);
                        setUser((u: any) => ({ ...u, totpEnabled: true }));
                        try { const cu = sessionStorage.getItem("profile_user"); if (cu) { const u = JSON.parse(cu); sessionStorage.setItem("profile_user", JSON.stringify({ ...u, totpEnabled: true })); } } catch {}
                        setTotpStep("idle");
                        setTotpQr("");
                        setTotpToken("");
                      } catch (err: any) { setTotpError(err.message); }
                      finally { setTotpLoading(false); }
                    }}
                    className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-sm font-semibold disabled:opacity-40 transition-colors"
                  >
                    {totpLoading ? "Verifying..." : "Activate Two-Step Verification"}
                  </button>
                </div>
              )}

              {totpStep === "disable" && (
                <div className="space-y-5">
                  <div className="space-y-1">
                    <p className="text-sm font-medium">Disable two-step verification</p>
                    <p className="text-xs text-zinc-400">Enter the 6-digit code from your authenticator app to confirm.</p>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={totpToken}
                    onChange={(e) => { setTotpToken(e.target.value.replace(/\D/g, "")); setTotpError(""); }}
                    className="w-full px-3 py-3 bg-zinc-900 rounded-xl border border-zinc-700 text-center tracking-[0.5em] text-lg font-bold focus:outline-none focus:border-zinc-500"
                    placeholder="000000"
                  />
                  {totpError && <p className="text-red-500 text-sm">{totpError}</p>}
                  <button
                    disabled={totpToken.length !== 6 || totpLoading}
                    onClick={async () => {
                      setTotpLoading(true); setTotpError("");
                      try {
                        const res = await fetch("/api/totp/disable", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ uid: auth.currentUser!.uid, token: totpToken }),
                        });
                        const data = await res.json();
                        if (!res.ok) throw new Error(data.error);
                        setTotpEnabled(false);
                        setUser((u: any) => ({ ...u, totpEnabled: false }));
                        try { const cu = sessionStorage.getItem("profile_user"); if (cu) { const u = JSON.parse(cu); sessionStorage.setItem("profile_user", JSON.stringify({ ...u, totpEnabled: false })); } } catch {}
                        setTotpStep("idle");
                        setTotpToken("");
                      } catch (err: any) { setTotpError(err.message); }
                      finally { setTotpLoading(false); }
                    }}
                    className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 text-sm font-semibold disabled:opacity-40 transition-colors"
                  >
                    {totpLoading ? "Disabling..." : "Confirm Disable"}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Change Password section */}
          {acSection === "password" && (
            <div className="px-4 py-6 space-y-5">
              {passwordSuccess ? (
                <div className="flex flex-col items-center gap-3 py-8">
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5" /></svg>
                  <p className="text-sm font-medium text-green-400">Password updated successfully</p>
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    <label className="text-xs text-zinc-400">Current password</label>
                    <input
                      type="password"
                      value={currentPasswordAc}
                      onChange={(e) => setCurrentPasswordAc(e.target.value)}
                      className="w-full px-3 py-2.5 bg-zinc-900 rounded-xl border border-zinc-700 text-sm focus:outline-none focus:border-zinc-500"
                      placeholder="Enter current password"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs text-zinc-400">New password</label>
                    <input
                      type="password"
                      value={newPasswordAc}
                      onChange={(e) => setNewPasswordAc(e.target.value)}
                      className="w-full px-3 py-2.5 bg-zinc-900 rounded-xl border border-zinc-700 text-sm focus:outline-none focus:border-zinc-500"
                      placeholder="Enter new password"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs text-zinc-400">Confirm new password</label>
                    <input
                      type="password"
                      value={confirmPasswordAc}
                      onChange={(e) => setConfirmPasswordAc(e.target.value)}
                      className="w-full px-3 py-2.5 bg-zinc-900 rounded-xl border border-zinc-700 text-sm focus:outline-none focus:border-zinc-500"
                      placeholder="Confirm new password"
                    />
                  </div>
                  {passwordError && <p className="text-red-500 text-sm">{passwordError}</p>}
                  <button
                    type="button"
                    disabled={passwordSaving || !currentPasswordAc || !newPasswordAc || !confirmPasswordAc}
                    onClick={async () => {
                      if (newPasswordAc !== confirmPasswordAc) { setPasswordError("Passwords do not match"); return; }
                      if (newPasswordAc.length < 6) { setPasswordError("Password must be at least 6 characters"); return; }
                      setPasswordSaving(true); setPasswordError("");
                      try {
                        const credential = EmailAuthProvider.credential(auth.currentUser!.email!, currentPasswordAc);
                        await reauthenticateWithCredential(auth.currentUser!, credential);
                        await updatePassword(auth.currentUser!, newPasswordAc);
                        setPasswordSuccess(true);
                      } catch (err: any) {
                        setPasswordError(err.message.replace("Firebase: ", "").replace(/ \(auth\/.*\)\.?/, ""));
                      } finally {
                        setPasswordSaving(false);
                      }
                    }}
                    className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-sm font-semibold disabled:opacity-40 transition-colors"
                  >
                    {passwordSaving ? "Updating..." : "Update Password"}
                  </button>
                </>
              )}
            </div>
          )}

          {/* Change Email section */}
          {acSection === "email" && (
            <div className="px-4 py-6 space-y-5">
              {!otpStep ? (
                <>
                  <div className="space-y-1">
                    <p className="text-xs text-zinc-400">Current email</p>
                    <p className="text-sm font-medium text-white">{auth.currentUser?.email}</p>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs text-zinc-400">New email address</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => { setEmail(e.target.value); setOtpVerified(false); }}
                      className="w-full px-3 py-2.5 bg-zinc-900 rounded-xl border border-zinc-700 text-sm focus:outline-none focus:border-zinc-500"
                      placeholder="Enter new email"
                    />
                  </div>

                  {emailChanged && !otpVerified && (
                    <div className="space-y-2">
                      <label className="text-xs text-zinc-400">Current password</label>
                      <input
                        type="password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        className="w-full px-3 py-2.5 bg-zinc-900 rounded-xl border border-zinc-700 text-sm focus:outline-none focus:border-zinc-500"
                        placeholder="Enter your password"
                      />
                      <p className="text-xs text-zinc-500">We&apos;ll send a verification code to your current email to confirm it&apos;s you.</p>
                    </div>
                  )}

                  {otpVerified && (
                    <div className="flex items-center gap-2 text-green-400 text-sm">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5" /></svg>
                      Identity verified
                    </div>
                  )}

                  {editError && <p className="text-red-500 text-sm">{editError}</p>}

                  {emailChanged && !otpVerified && (
                    <button
                      type="button"
                      onClick={sendOtp}
                      disabled={otpSending || !currentPassword}
                      className="w-full py-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-sm font-semibold disabled:opacity-40 transition-colors"
                    >
                      {otpSending ? "Sending code..." : "Send Verification Code"}
                    </button>
                  )}

                  {emailChanged && otpVerified && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={async () => {
                        setSaving(true); setEditError("");
                        try {
                          await verifyBeforeUpdateEmail(auth.currentUser!, email);
                          try { sessionStorage.removeItem("profile_user"); sessionStorage.removeItem("profile_posts"); } catch {}
                          await signOut(auth);
                          router.push("/login?msg=verify-email");
                        } catch (err: any) { setEditError(err.message); }
                        finally { setSaving(false); }
                      }}
                      className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-sm font-semibold disabled:opacity-40 transition-colors"
                    >
                      {saving ? "Saving..." : "Update Email"}
                    </button>
                  )}
                </>
              ) : (
                /* OTP step */
                <div className="space-y-5">
                  <div className="space-y-1">
                    <p className="text-sm font-medium">Enter verification code</p>
                    <p className="text-xs text-zinc-400">A 6-digit code was sent to <span className="text-white">{auth.currentUser?.email}</span></p>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                    className="w-full px-3 py-3 bg-zinc-900 rounded-xl border border-zinc-700 text-center tracking-[0.5em] text-lg font-bold focus:outline-none focus:border-zinc-500"
                    placeholder="000000"
                  />
                  {editError && <p className="text-red-500 text-sm">{editError}</p>}
                  <button
                    type="button"
                    onClick={verifyOtp}
                    disabled={otpCode.length !== 6}
                    className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-sm font-semibold disabled:opacity-40 transition-colors"
                  >
                    Verify Code
                  </button>
                </div>
              )}
            </div>
          )}
          {/* Deactivate Account section */}
          {acSection === "deactivate" && (
            <div className="px-4 py-6 space-y-5">
              {banSuccess ? (
                <div className="flex flex-col items-center gap-3 py-8 text-center">
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#facc15" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 8v4m0 4h.01"/></svg>
                  <p className="text-sm font-medium text-yellow-400">Account deactivated</p>
                  <p className="text-xs text-zinc-400">Your account has been temporarily deactivated. You will be logged out now.</p>
                </div>
              ) : (
                <>
                  <div className="p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-xl space-y-1">
                    <p className="text-sm font-medium text-yellow-400">Temporarily deactivate your account</p>
                    <p className="text-xs text-zinc-400">Your profile, posts and data will be hidden until the deactivation period ends. You can log back in at any time to reactivate.</p>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs text-zinc-400">Deactivation duration</label>
                    <div className="grid grid-cols-3 gap-2">
                      {[1, 3, 7, 14, 30, 60].map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setBanDays(d)}
                          className={`py-2 rounded-xl text-sm font-medium border transition-colors ${
                            banDays === d
                              ? "bg-yellow-500/20 border-yellow-500/50 text-yellow-400"
                              : "bg-zinc-900 border-zinc-700 text-zinc-400 hover:border-zinc-500"
                          }`}
                        >
                          {d} {d === 1 ? "day" : "days"}
                        </button>
                      ))}
                    </div>
                  </div>
                  {banError && <p className="text-red-500 text-sm">{banError}</p>}
                  <button
                    disabled={banLoading}
                    onClick={async () => {
                      setBanLoading(true); setBanError("");
                      try {
                        const res = await fetch(`/api/users/${auth.currentUser!.uid}/ban`, {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ days: banDays }),
                        });
                        const data = await res.json();
                        if (!res.ok) throw new Error(data.error);
                        setBanSuccess(true);
                        setTimeout(async () => {
                          try { sessionStorage.clear(); } catch {}
                          await signOut(auth);
                          router.push("/login");
                        }, 2500);
                      } catch (err: any) { setBanError(err.message); }
                      finally { setBanLoading(false); }
                    }}
                    className="w-full py-3 rounded-xl bg-yellow-500/20 hover:bg-yellow-500/30 border border-yellow-500/40 text-yellow-400 text-sm font-semibold disabled:opacity-40 transition-colors"
                  >
                    {banLoading ? "Deactivating..." : `Deactivate for ${banDays} ${banDays === 1 ? "day" : "days"}`}
                  </button>
                </>
              )}
            </div>
          )}

          {/* Delete Account section */}
          {acSection === "delete" && (
            <div className="px-4 py-6 space-y-5">
              <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl space-y-1">
                <p className="text-sm font-medium text-red-400">This action is permanent</p>
                <p className="text-xs text-zinc-400">Your account, all posts, followers and data will be permanently deleted. This cannot be undone.</p>
              </div>
              {!deleteStep ? (
                <button
                  onClick={() => setDeleteStep(true)}
                  className="w-full py-3 rounded-xl bg-red-600/20 hover:bg-red-600/30 border border-red-600/40 text-red-400 text-sm font-semibold transition-colors"
                >
                  I want to delete my account
                </button>
              ) : (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-xs text-zinc-400">Enter your password to confirm</label>
                    <input
                      type="password"
                      value={deletePassword}
                      onChange={(e) => setDeletePassword(e.target.value)}
                      className="w-full px-3 py-2.5 bg-zinc-900 rounded-xl border border-zinc-700 text-sm focus:outline-none focus:border-zinc-500"
                      placeholder="Your password"
                      autoFocus
                    />
                  </div>
                  {deleteError && <p className="text-red-500 text-sm">{deleteError}</p>}
                  <button
                    disabled={deleteLoading || !deletePassword}
                    onClick={handleDeleteAccount}
                    className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 text-sm font-semibold disabled:opacity-40 transition-colors"
                  >
                    {deleteLoading ? "Deleting..." : "Permanently Delete Account"}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setDeleteStep(false); setDeletePassword(""); setDeleteError(""); }}
                    className="w-full py-2 text-sm text-zinc-500 hover:text-zinc-300"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>

      {showShare && user && (
        <ShareSheet
          url={`${typeof window !== "undefined" ? window.location.origin : ""}/profile/${user.username}`}
          title={`@${user.username}`}
          onClose={() => setShowShare(false)}
        />
      )}
    </>
  );
}
