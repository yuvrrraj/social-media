import mongoose, { Schema, models } from "mongoose";

const StorySchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  mediaUrl: { type: String, required: true },
  mediaType: { type: String, enum: ["image", "video"], default: "image" },
  caption: String,
  music: {
    source: { type: String, enum: ["youtube", "spotify"], default: "youtube" },
    videoId: String,
    title: String,
    thumbnail: String,
    startTime: { type: Number, default: 0 },
    endTime: { type: Number, default: 30 },
    // spotify fields
    trackId: String,
    artist: String,
    albumArt: String,
    previewUrl: String,
    durationMs: Number,
  },
  viewers: [{ type: Schema.Types.ObjectId, ref: "User" }],
  storyDuration: { type: Number, default: 30, min: 30, max: 90 },
  expiresAt: { type: Date, default: () => new Date(Date.now() + 24 * 60 * 60 * 1000) },
}, { timestamps: true });

StorySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default models.Story || mongoose.model("Story", StorySchema);
