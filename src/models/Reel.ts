import mongoose, { Schema, models } from "mongoose";

const ReelSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  videoUrl: { type: String, required: true },
  thumbnailUrl: String,
  caption: String,
  likes: { type: Number, default: 0 },
  likedBy: [{ type: Schema.Types.ObjectId, ref: "User" }],
  views: { type: Number, default: 0 },
  hashtags: [String],
  duration: Number,
  muteOriginalAudio: { type: Boolean, default: false },
  isArchived: { type: Boolean, default: false },
  comments: [{
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    username: String,
    text: String,
    createdAt: { type: Date, default: Date.now },
  }],
  commentsCount: { type: Number, default: 0 },
  reposts: [{ type: Schema.Types.ObjectId, ref: "User" }],
  repostsCount: { type: Number, default: 0 },
}, { timestamps: true });

ReelSchema.index({ userId: 1, createdAt: -1 });

export default models.Reel || mongoose.model("Reel", ReelSchema);
