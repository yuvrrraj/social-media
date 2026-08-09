"use client";
import { useState, Suspense } from "react";
import { signInWithEmailAndPassword, GoogleAuthProvider, GithubAuthProvider, TwitterAuthProvider, signInWithPopup, sendPasswordResetEmail } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";

function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const verifyMsg = searchParams.get("msg") === "verify-email";

  // totp step state
  const [totpStep, setTotpStep] = useState(false);
  const [totpUid, setTotpUid] = useState("");
  const [totpToken, setTotpToken] = useState("");
  const [totpLoading, setTotpLoading] = useState(false);

  // forgot password state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetInput, setResetInput] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState("");
  const [resetSent, setResetSent] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      let loginEmail = email;
      if (!email.includes("@")) {
        const res = await fetch(`/api/users/lookup?username=${encodeURIComponent(email)}`);
        const data = await res.json();
        if (!res.ok || !data.email) throw new Error("No account found with that username");
        loginEmail = data.email;
      }
      const result = await signInWithEmailAndPassword(auth, loginEmail, password);
      const uid = result.user.uid;

      // check if TOTP is enabled
      const userRes = await fetch(`/api/users/${uid}`);
      const userData = await userRes.json();
      if (userData.user?.totpEnabled) {
        // sign out immediately — only let through after TOTP
        await import("firebase/auth").then(({ signOut }) => signOut(auth));
        setTotpUid(uid);
        setTotpStep(true);
        setLoading(false);
        return;
      }

      router.push("/feed");
    } catch (err: any) {
      setError(err.message.replace("Firebase: ", "").replace(/ \(auth\/.*\)\.?/, "").replace("There is no user record corresponding to the provided identifier.", "No account found with that email or username.").replace("The supplied auth credential is incorrect, malformed or has expired.", "Incorrect password. Please try again.").replace("The password is invalid or the user does not have a password.", "Incorrect password. Please try again."));
    } finally {
      setLoading(false);
    }
  }

  async function handleTotpVerify() {
    setTotpLoading(true);
    setError("");
    try {
      const res = await fetch("/api/totp/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uid: totpUid, token: totpToken }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Invalid code");

      // TOTP passed — sign back in
      let loginEmail = email;
      if (!email.includes("@")) {
        const r = await fetch(`/api/users/lookup?username=${encodeURIComponent(email)}`);
        const d = await r.json();
        loginEmail = d.email;
      }
      await signInWithEmailAndPassword(auth, loginEmail, password);
      router.push("/feed");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setTotpLoading(false);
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

  async function handleForgotPassword(e: React.FormEvent) {
    e.preventDefault();
    setResetLoading(true);
    setResetError("");
    try {
      let resetEmail = resetInput.trim();
      // if username, look up email
      if (!resetEmail.includes("@")) {
        const res = await fetch(`/api/users/lookup?username=${encodeURIComponent(resetEmail)}`);
        const data = await res.json();
        if (!res.ok || !data.email) throw new Error("No account found with that username");
        resetEmail = data.email;
      }
      await sendPasswordResetEmail(auth, resetEmail);
      setResetSent(true);
    } catch (err: any) {
      setResetError(err.message.replace("Firebase: ", "").replace(/ \(auth\/.*\)\.?/, ""));
    } finally {
      setResetLoading(false);
    }
  }

  function closeForgot() {
    setForgotOpen(false);
    setResetInput("");
    setResetError("");
    setResetSent(false);
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-black text-white px-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center space-y-1">
          <Image src="/logo.png" alt="Aura Yc" width={120} height={48} className="h-12 w-auto object-contain mx-auto" />
          <p className="text-zinc-400 text-sm">Sign in to see photos from your friends</p>
        </div>

        <div className="border border-zinc-800 rounded-2xl p-8 space-y-4">
          {verifyMsg && (
            <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg px-3 py-2">
              <p className="text-blue-400 text-sm">A verification link was sent to your new email. Click it to confirm, then log in with your new email.</p>
            </div>
          )}
          {error && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
              <p className="text-red-400 text-sm">{error}</p>
            </div>
          )}

          <button onClick={() => handleSocialLogin(new GoogleAuthProvider())}
            className="w-full py-2.5 bg-zinc-900 border border-zinc-700 rounded-lg hover:bg-zinc-800 transition-colors flex items-center justify-center gap-3 text-sm font-medium">
            <svg width="18" height="18" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            Continue with Google
          </button>

          <button onClick={() => handleSocialLogin(new GithubAuthProvider())}
            className="w-full py-2.5 bg-zinc-900 border border-zinc-700 rounded-lg hover:bg-zinc-800 transition-colors flex items-center justify-center gap-3 text-sm font-medium">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="white">
              <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
            </svg>
            Continue with GitHub
          </button>

          <button onClick={() => handleSocialLogin(new TwitterAuthProvider())}
            className="w-full py-2.5 bg-zinc-900 border border-zinc-700 rounded-lg hover:bg-zinc-800 transition-colors flex items-center justify-center gap-3 text-sm font-medium">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="white">
              <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.737-8.835L1.254 2.25H8.08l4.253 5.622 5.911-5.622zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
            </svg>
            Continue with X (Twitter)
          </button>

          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-zinc-800" />
            <span className="text-zinc-500 text-xs">OR</span>
            <div className="flex-1 h-px bg-zinc-800" />
          </div>

          <form onSubmit={handleLogin} className="space-y-3">
            <div className="relative">
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
              </svg>
              <input type="text" placeholder="Email or username" value={email} onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 bg-zinc-900 rounded-lg border border-zinc-700 focus:outline-none focus:border-zinc-500 text-sm" />
            </div>
            <div className="relative">
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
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

            <div className="flex justify-end">
              <button type="button" onClick={() => { setForgotOpen(true); setResetInput(email); }}
                className="text-xs text-zinc-400 hover:text-white">
                Forgot password?
              </button>
            </div>

            <button type="submit" disabled={loading}
              className="w-full py-2.5 bg-blue-600 rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50 text-sm transition-colors">
              {loading ? "Signing in..." : "Log in"}
            </button>
          </form>

          <p className="text-center text-sm text-zinc-400">
            Don&apos;t have an account?{" "}
            <Link href="/register" className="text-blue-400 font-semibold hover:underline">Sign up</Link>
          </p>
        </div>
      </div>

      {/* TOTP Step */}
      {totpStep && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4">
          <div className="bg-zinc-900 rounded-2xl w-full max-w-sm p-6 space-y-4 border border-zinc-800">
            <div className="text-center space-y-1">
              <div className="flex justify-center mb-2">
                <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-blue-400">
                  <rect x="3" y="11" width="18" height="11" rx="2"/>
                  <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                  <circle cx="12" cy="16" r="1" fill="currentColor"/>
                </svg>
              </div>
              <h2 className="text-lg font-bold">Two-Factor Authentication</h2>
              <p className="text-zinc-400 text-sm">Enter the 6-digit code from your Google Authenticator app</p>
            </div>
            {error && (
              <div className="bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                <p className="text-red-400 text-sm">{error}</p>
              </div>
            )}
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={totpToken}
              onChange={(e) => { setTotpToken(e.target.value.replace(/\D/g, "")); setError(""); }}
              placeholder="000000"
              autoFocus
              className="w-full px-4 py-3 bg-zinc-800 rounded-lg border border-zinc-700 text-center text-xl tracking-widest focus:outline-none focus:border-zinc-500"
            />
            <button
              onClick={handleTotpVerify}
              disabled={totpToken.length !== 6 || totpLoading}
              className="w-full py-2.5 bg-blue-600 rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50 text-sm transition-colors"
            >
              {totpLoading ? "Verifying..." : "Verify"}
            </button>
            <button
              onClick={() => { setTotpStep(false); setTotpToken(""); setError(""); }}
              className="w-full text-sm text-zinc-500 hover:text-zinc-300"
            >
              Back to login
            </button>
          </div>
        </div>
      )}

      {/* Forgot Password Modal */}
      {forgotOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
          <div className="bg-zinc-900 rounded-2xl w-full max-w-sm p-6 space-y-4 border border-zinc-800">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Reset Password</h2>
              <button onClick={closeForgot} className="text-zinc-400 hover:text-white text-xl leading-none">✕</button>
            </div>

            {resetSent ? (
              <div className="space-y-4 text-center">
                <div className="text-4xl">📧</div>
                <p className="text-sm text-zinc-300">Password reset link sent! Check your email inbox and click the link to reset your password.</p>
                <p className="text-xs text-zinc-500 bg-zinc-800 rounded-lg px-3 py-2">💡 Don&apos;t see it? Check your <span className="text-yellow-400 font-medium">Spam</span> or <span className="text-yellow-400 font-medium">Junk</span> folder — reset emails sometimes land there.</p>
                <button onClick={closeForgot} className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-sm font-semibold">
                  Back to Login
                </button>
              </div>
            ) : (
              <form onSubmit={handleForgotPassword} className="space-y-4">
                <p className="text-sm text-zinc-400">Enter your email or username and we&apos;ll send you a link to reset your password.</p>
                <div className="relative">
                  <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                  </svg>
                  <input
                    type="text"
                    placeholder="Email or username"
                    value={resetInput}
                    onChange={(e) => setResetInput(e.target.value)}
                    className="w-full pl-9 pr-4 py-2.5 bg-zinc-800 rounded-lg border border-zinc-700 focus:outline-none focus:border-zinc-500 text-sm"
                    autoFocus
                  />
                </div>
                {resetError && <p className="text-red-500 text-sm">{resetError}</p>}
                <div className="flex gap-3">
                  <button type="button" onClick={closeForgot}
                    className="flex-1 py-2.5 rounded-xl border border-zinc-700 text-sm hover:bg-zinc-800">
                    Cancel
                  </button>
                  <button type="submit" disabled={resetLoading || !resetInput.trim()}
                    className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-sm font-semibold disabled:opacity-40">
                    {resetLoading ? "Sending..." : "Send Link"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
