"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import { auth } from "@/lib/firebase";
import { useRouter } from "next/navigation";

export default function CompleteProfilePage() {
  const [username, setUsername] = useState("");
  const [name, setName] = useState("");
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState("");
  const [pfp, setPfp] = useState<File | null>(null);
  const [pfpPreview, setPfpPreview] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (firebaseUser) => {
      if (!firebaseUser) return router.replace("/login");

      if (firebaseUser.displayName) setName(firebaseUser.displayName);

      const res = await fetch(`/api/users/${firebaseUser.uid}`);
      const data = await res.json();
      // if username is already a real one (not the auto-generated uid slice), skip
      const autoUsername = firebaseUser.uid.slice(0, 15);
      if (data.user?.username && data.user.username !== autoUsername) {
        router.replace("/feed");
        return;
      }
      setChecking(false);
    });
    return () => unsubscribe();
  }, [router]);

  function handlePfpChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPfp(file);
    setPfpPreview(URL.createObjectURL(file));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!username.trim()) return setError("Username is required");
    if (!dob) return setError("Date of birth is required");
    if (!gender) return setError("Gender is required");

    const firebaseUser = auth.currentUser;
    if (!firebaseUser) return router.replace("/login");

    setLoading(true);
    setError("");

    try {
      let avatarUrl = firebaseUser.photoURL || "";

      if (pfp) {
        const formData = new FormData();
        formData.append("file", pfp);
        formData.append("upload_preset", "social_media");
        formData.append("folder", "avatars");
        const res = await fetch(
          `https://api.cloudinary.com/v1_1/${process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME}/image/upload`,
          { method: "POST", body: formData }
        );
        const data = await res.json();
        if (data.secure_url) avatarUrl = data.secure_url;
      }

      const res = await fetch(`/api/users/${firebaseUser.uid}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          name,
          dob,
          gender,
          avatar: avatarUrl,
          email: firebaseUser.email || `${firebaseUser.uid}@placeholder.local`,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save profile");

      router.replace("/feed");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (checking)
    return <div className="flex items-center justify-center min-h-screen text-zinc-500">Loading...</div>;

  return (
    <div className="min-h-screen flex items-center justify-center bg-black text-white px-4 py-8">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center space-y-1">
          <Image src="/logo.png" alt="Aura Yc" width={120} height={48} className="h-12 w-auto object-contain mx-auto" />
          <p className="text-zinc-400 text-sm">Complete your profile to continue</p>
        </div>

        <div className="border border-zinc-800 rounded-2xl p-8">
          {error && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2 mb-4">
              <p className="text-red-400 text-sm">{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="flex flex-col items-center gap-2 mb-2">
              <label htmlFor="pfp" className="cursor-pointer">
                <div className="w-20 h-20 rounded-full bg-zinc-800 border-2 border-zinc-600 overflow-hidden flex items-center justify-center hover:border-zinc-400 transition-colors">
                  {pfpPreview ? (
                    <Image src={pfpPreview} alt="pfp" width={80} height={80} className="w-full h-full object-cover" />
                  ) : (
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#71717a" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
                    </svg>
                  )}
                </div>
              </label>
              <input id="pfp" type="file" accept="image/*" onChange={handlePfpChange} className="hidden" />
              <span className="text-zinc-400 text-xs">Tap to add profile photo</span>
            </div>

            <div className="relative">
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
              </svg>
              <input type="text" placeholder="Username" value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s/g, ""))}
                className="w-full pl-9 pr-4 py-2.5 bg-zinc-900 rounded-lg border border-zinc-700 focus:outline-none focus:border-zinc-500 text-sm" />
            </div>

            <div className="relative">
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
              </svg>
              <input type="text" placeholder="Full name (optional)" value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 bg-zinc-900 rounded-lg border border-zinc-700 focus:outline-none focus:border-zinc-500 text-sm" />
            </div>

            <div className="relative">
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
              </svg>
              <input type="date" value={dob} onChange={(e) => setDob(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 bg-zinc-900 rounded-lg border border-zinc-700 focus:outline-none focus:border-zinc-500 text-sm text-white" />
            </div>

            <select value={gender} onChange={(e) => setGender(e.target.value)}
              className="w-full px-4 py-2.5 bg-zinc-900 rounded-lg border border-zinc-700 focus:outline-none focus:border-zinc-500 text-sm text-white">
              <option value="" disabled>Select gender</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
              <option value="prefer_not_to_say">Prefer not to say</option>
            </select>

            <button type="submit" disabled={loading}
              className="w-full py-2.5 bg-blue-600 rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50 text-sm transition-colors mt-1">
              {loading ? "Saving..." : "Complete Profile"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
