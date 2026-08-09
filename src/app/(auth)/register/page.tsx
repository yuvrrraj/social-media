"use client";
import { useState } from "react";
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  GithubAuthProvider,
  signInWithPopup,
  updateProfile,
} from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";

export default function RegisterPage() {
  const [step, setStep] = useState(1);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState("");
  const [pfp, setPfp] = useState<File | null>(null);
  const [pfpPreview, setPfpPreview] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  function handlePfpChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPfp(file);
    setPfpPreview(URL.createObjectURL(file));
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    if (!username.trim()) return setError("Username is required");
    if (!dob) return setError("Date of birth is required");
    if (!gender) return setError("Gender is required");
    setLoading(true);
    setError("");
    try {
      const { user } = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(user, { displayName: username });

      // save user to DB immediately without waiting for pfp
      await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uid: user.uid, username, email, name, dob, gender, avatar: "" }),
      });

      router.push("/feed");

      // upload pfp in background after redirect
      if (pfp) {
        const base64 = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve((reader.result as string).split(",")[1]);
          reader.readAsDataURL(pfp);
        });
        const res = await fetch("/api/upload/image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ file: base64, fileName: "profile.jpg", folder: `/users/${user.uid}` }),
        });
        const data = await res.json();
        if (data.url) {
          await fetch("/api/users", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ uid: user.uid, avatar: data.url }),
          });
        }
      }
    } catch (err: any) {
      setError(err.message.replace("Firebase: ", "").replace(/ \(auth\/.*\)\.?/, ""));
    } finally {
      setLoading(false);
    }
  }

  async function handleSocialLogin(provider: any) {
    setError("");
    try {
      const result = await signInWithPopup(auth, provider);
      const uid = result.user.uid;
      const res = await fetch(`/api/users/${uid}`);
      const data = await res.json();
      const autoUsername = uid.slice(0, 15);
      if (!data.user?.username || data.user.username === autoUsername) {
        router.push("/complete-profile");
      } else {
        router.push("/feed");
      }
    } catch (err: any) {
      setError(err.message.replace("Firebase: ", "").replace(/ \(auth\/.*\)\.?/, ""));
    }
  }

  function handleGoogle() { handleSocialLogin(new GoogleAuthProvider()); }
  function handleGithub() { handleSocialLogin(new GithubAuthProvider()); }

  return (
    <div className="min-h-screen flex items-center justify-center bg-black text-white px-4 py-8">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center space-y-1">
          <Image src="/logo.png" alt="Aura Yc" width={120} height={48} className="h-12 w-auto object-contain mx-auto" />
          <p className="text-zinc-400 text-sm">Create your account</p>
        </div>

        <div className="border border-zinc-800 rounded-2xl p-8 space-y-4">
          {error && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
              <p className="text-red-400 text-sm">{error}</p>
            </div>
          )}

          {step === 1 && (
            <>
              <button onClick={handleGoogle} className="w-full py-2.5 bg-zinc-900 border border-zinc-700 rounded-lg hover:bg-zinc-800 transition-colors flex items-center justify-center gap-3 text-sm font-medium">
                <svg width="18" height="18" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                Sign up with Google
              </button>

              <button onClick={handleGithub} className="w-full py-2.5 bg-zinc-900 border border-zinc-700 rounded-lg hover:bg-zinc-800 transition-colors flex items-center justify-center gap-3 text-sm font-medium">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="white">
                  <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
                </svg>
                Sign up with GitHub
              </button>

              <div className="flex items-center gap-3">
                <div className="flex-1 h-px bg-zinc-800" />
                <span className="text-zinc-500 text-xs">OR</span>
                <div className="flex-1 h-px bg-zinc-800" />
              </div>

              <div className="space-y-3">
                <div className="relative">
                  <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
                  <input type="text" placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s/g, ""))}
                    className="w-full pl-9 pr-4 py-2.5 bg-zinc-900 rounded-lg border border-zinc-700 focus:outline-none focus:border-zinc-500 text-sm" />
                </div>
                <div className="relative">
                  <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" /></svg>
                  <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-9 pr-4 py-2.5 bg-zinc-900 rounded-lg border border-zinc-700 focus:outline-none focus:border-zinc-500 text-sm" />
                </div>
                <div className="relative">
                  <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>
                  <input type={showPassword ? "text" : "password"} placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-9 pr-10 py-2.5 bg-zinc-900 rounded-lg border border-zinc-700 focus:outline-none focus:border-zinc-500 text-sm" />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300">
                    {showPassword ? (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" /><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" /><line x1="1" y1="1" x2="23" y2="23" /></svg>
                    ) : (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
                    )}
                  </button>
                </div>
                <button type="button" onClick={() => {
                  if (!username || !email || !password) return setError("Please fill all fields");
                  setError("");
                  setStep(2);
                }} className="w-full py-2.5 bg-blue-600 rounded-lg font-semibold hover:bg-blue-700 text-sm transition-colors">
                  Continue
                </button>
              </div>
            </>
          )}

          {step === 2 && (
            <form onSubmit={handleRegister} className="space-y-3">
              {/* PFP Upload */}
              <div className="flex flex-col items-center gap-2">
                <label htmlFor="pfp" className="cursor-pointer">
                  <div className="w-20 h-20 rounded-full bg-zinc-800 border-2 border-zinc-600 overflow-hidden flex items-center justify-center hover:border-zinc-400 transition-colors">
                    {pfpPreview ? (
                      <Image src={pfpPreview} alt="pfp" width={80} height={80} className="w-full h-full object-cover" />
                    ) : (
                      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#71717a" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
                    )}
                  </div>
                </label>
                <input id="pfp" type="file" accept="image/*" onChange={handlePfpChange} className="hidden" />
                <span className="text-zinc-400 text-xs">Tap to add profile photo</span>
              </div>

              <div className="relative">
                <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
                <input type="text" placeholder="Full name (optional)" value={name} onChange={(e) => setName(e.target.value)}
                  className="w-full pl-9 pr-4 py-2.5 bg-zinc-900 rounded-lg border border-zinc-700 focus:outline-none focus:border-zinc-500 text-sm" />
              </div>

              <div className="relative">
                <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></svg>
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

              <div className="flex gap-2">
                <button type="button" onClick={() => setStep(1)} className="flex-1 py-2.5 bg-zinc-800 rounded-lg text-sm hover:bg-zinc-700 transition-colors">
                  Back
                </button>
                <button type="submit" disabled={loading} className="flex-1 py-2.5 bg-blue-600 rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50 text-sm transition-colors">
                  {loading ? "Creating..." : "Sign up"}
                </button>
              </div>
            </form>
          )}

          {step === 1 && (
            <p className="text-center text-sm text-zinc-400">
              Already have an account?{" "}
              <Link href="/login" className="text-blue-400 font-semibold hover:underline">Log in</Link>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
