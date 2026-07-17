"use client";
import { useState } from "react";
import { signInWithEmailAndPassword, GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const router = useRouter();

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    try {
      await signInWithEmailAndPassword(auth, email, password);
      router.push("/feed");
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleGoogle() {
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
      router.push("/feed");
    } catch (err: any) {
      setError(err.message);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-black text-white">
      <div className="w-full max-w-sm p-8 border border-zinc-800 rounded-2xl space-y-4">
        <h1 className="text-2xl font-bold text-center">Sign In</h1>
        {error && <p className="text-red-500 text-sm">{error}</p>}
        <form onSubmit={handleLogin} className="space-y-3">
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-4 py-2 bg-zinc-900 rounded-lg border border-zinc-700 focus:outline-none"
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-4 py-2 bg-zinc-900 rounded-lg border border-zinc-700 focus:outline-none"
          />
          <button type="submit" className="w-full py-2 bg-blue-600 rounded-lg font-semibold hover:bg-blue-700">
            Login
          </button>
        </form>
        <button onClick={handleGoogle} className="w-full py-2 bg-zinc-800 rounded-lg hover:bg-zinc-700">
          Continue with Google
        </button>
        <p className="text-center text-sm text-zinc-400">
          No account? <a href="/register" className="text-blue-400">Register</a>
        </p>
      </div>
    </div>
  );
}
