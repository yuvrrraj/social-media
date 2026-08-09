import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import User from "@/models/User";
import Post from "@/models/Post";
import Reel from "@/models/Reel";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ uid: string }> }) {
  await connectDB();
  const { uid } = await params;
  const user = await User.findOne({ firebaseUid: uid }).lean() as any;
  if (!user) return NextResponse.json({ collections: [] });

  const collections = user.savedCollections || [];

  // populate post/reel items
  const populated = await Promise.all(collections.map(async (col: any) => {
    const items = await Promise.all((col.items || []).map(async (item: any) => {
      if (item.type === "music") return { ...item };
      try {
        if (item.type === "post") {
          const post = await Post.findById(item.itemId).populate("userId", "username avatar").lean() as any;
          if (!post) return null;
          post.user = post.userId;
          return { ...item, post };
        }
        if (item.type === "reel") {
          const reel = await Reel.findById(item.itemId).populate("userId", "username avatar").lean() as any;
          if (!reel) return null;
          reel.user = reel.userId;
          return { ...item, reel };
        }
      } catch { return null; }
      return null;
    }));
    return { ...col, items: items.filter(Boolean) };
  }));

  return NextResponse.json({ collections: populated });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ uid: string }> }) {
  await connectDB();
  const { uid } = await params;
  const body = await req.json();
  const { action, collectionName, itemType, itemId, music, newName } = body;

  const user = await User.findOne({ firebaseUid: uid });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  if (action === "create_collection") {
    const exists = user.savedCollections?.find((c: any) => c.name === collectionName);
    if (exists) return NextResponse.json({ error: "Collection already exists" }, { status: 400 });
    user.savedCollections = [...(user.savedCollections || []), { name: collectionName, items: [] }];
    await user.save();
    return NextResponse.json({ ok: true });
  }

  if (action === "rename_collection") {
    const col = user.savedCollections?.find((c: any) => c.name === collectionName);
    if (!col) return NextResponse.json({ error: "Not found" }, { status: 404 });
    col.name = newName;
    await user.save();
    return NextResponse.json({ ok: true });
  }

  if (action === "delete_collection") {
    user.savedCollections = (user.savedCollections || []).filter((c: any) => c.name !== collectionName);
    await user.save();
    return NextResponse.json({ ok: true });
  }

  if (action === "save") {
    const targetCol = collectionName || "All Posts";
    let col = user.savedCollections?.find((c: any) => c.name === targetCol);
    if (!col) {
      user.savedCollections = [...(user.savedCollections || []), { name: targetCol, items: [] }];
      col = user.savedCollections[user.savedCollections.length - 1];
    }
    // avoid duplicates
    const alreadySaved = itemType === "music"
      ? col.items.find((i: any) => i.type === "music" && i.music?.videoId === music?.videoId)
      : col.items.find((i: any) => i.itemId === itemId);
    if (!alreadySaved) {
      col.items.push(itemType === "music" ? { type: "music", music } : { type: itemType, itemId });
    }
    await user.save();
    return NextResponse.json({ ok: true });
  }

  if (action === "unsave") {
    for (const col of (user.savedCollections || [])) {
      col.items = col.items.filter((i: any) =>
        itemType === "music" ? !(i.type === "music" && i.music?.videoId === music?.videoId) : i.itemId !== itemId
      );
    }
    await user.save();
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
