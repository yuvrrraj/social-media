import mongoose, { Schema, models } from "mongoose";

const UserSchema = new Schema({
  firebaseUid: { type: String, required: true, unique: true },
  username: { type: String, required: true, unique: true },
  email: { type: String, required: true, unique: true },
  name: String,
  bio: String,
  avatar: String,
  coverImage: String,
  dob: Date,
  gender: { type: String, enum: ["male", "female", "other", "prefer_not_to_say"] },
  followers: [{ type: Schema.Types.ObjectId, ref: "User" }],
  following: [{ type: Schema.Types.ObjectId, ref: "User" }],
  isVerified: { type: Boolean, default: false },
  totpSecret: { type: String, default: null },
  totpEnabled: { type: Boolean, default: false },
  blockedUsers: [{ type: Schema.Types.ObjectId, ref: "User" }],
  bannedUntil: { type: Date, default: null },
  repostedReels: [{ type: Schema.Types.ObjectId, ref: "Reel" }],
  savedCollections: [{
    name: { type: String, required: true },
    items: [{
      type: { type: String, enum: ["post", "reel", "music"] },
      itemId: String,
      // for music saves
      music: {
        videoId: String,
        title: String,
        thumbnail: String,
        channel: String,
        startTime: Number,
        endTime: Number,
      },
      savedAt: { type: Date, default: Date.now },
    }],
  }],
}, { timestamps: true });

export default models.User || mongoose.model("User", UserSchema);
