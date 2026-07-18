"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import { auth } from "@/lib/firebase";
import { useRouter } from "next/navigation";
import { signOut } from "firebase/auth";

export default function ProfilePage() {
  const [user, setUser] = useState<any>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (firebaseUser) => {
      if (!firebaseUser) return router.push("/login");
      const res = await fetch(`/api/users/${firebaseUser.uid}`);
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
        setPosts(data.posts || []);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [router]);

  async function handleLogout() {
    await signOut(auth);
    router.push("/login");
  }

  if (loading) return <div className="flex items-center justify-center min-h-screen text-zinc-500">Loading...</div>;

  return (
    <div className="max-w-xl mx-auto">
      <div className="px-4 py-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <Image
              src={user?.avatar || "/default-avatar.png"}
              alt={user?.username || "profile"}
              width={80}
              height={80}
              className="rounded-full object-cover w-20 h-20 border-2 border-zinc-700"
            />
            <div>
              <h1 className="text-xl font-bold">{user?.username || auth.currentUser?.email}</h1>
              {user?.name && <p className="text-zinc-400 text-sm">{user.name}</p>}
              {user?.bio && <p className="text-zinc-300 text-sm mt-1">{user.bio}</p>}
            </div>
          </div>
          <button onClick={handleLogout} className="text-sm text-zinc-400 hover:text-white border border-zinc-700 px-3 py-1.5 rounded-lg">
            Logout
          </button>
        </div>

        <div className="flex gap-6 mb-6 text-center">
          <div>
            <p className="font-bold text-lg">{posts.length}</p>
            <p className="text-zinc-400 text-sm">Posts</p>
          </div>
          <div>
            <p className="font-bold text-lg">{user?.followers?.length || 0}</p>
            <p className="text-zinc-400 text-sm">Followers</p>
          </div>
          <div>
            <p className="font-bold text-lg">{user?.following?.length || 0}</p>
            <p className="text-zinc-400 text-sm">Following</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-0.5">
        {posts.map((post) =>
          post.images?.[0] ? (
            <div key={post._id} className="aspect-square relative">
              <Image src={post.images[0]} alt="post" fill className="object-cover" />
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
    </div>
  );
}
