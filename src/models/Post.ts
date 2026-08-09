import mongoose, { Schema, models } from "mongoose";

const PostSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  caption: String,
  mediaUrl: String,
  mediaType: { type: String, enum: ["image", "video"], default: "image" },
  mediaWidth: Number,
  mediaHeight: Number,
  cropX: Number,
  cropY: Number,
  cropW: Number,
  cropH: Number,
  mediaItems: [{
    url: String,
    type: { type: String, enum: ["image", "video"], default: "image" },
    width: Number,
    height: Number,
    cropX: Number,
    cropY: Number,
    cropW: Number,
    cropH: Number,
  }],
  likesCount: { type: Number, default: 0 },
  likedBy: [{ type: Schema.Types.ObjectId, ref: "User" }],
  commentsCount: { type: Number, default: 0 },
  sharesCount: { type: Number, default: 0 },
  hashtags: [String],
  location: String,
  isArchived: { type: Boolean, default: false },
  comments: [{
    username: String,
    text: String,
    createdAt: { type: Date, default: Date.now },
  }],
  music: {
    videoId: String,
    title: String,
    thumbnail: String,
    startTime: { type: Number, default: 0 },
    endTime: { type: Number, default: 30 },
  },
}, { timestamps: true });

PostSchema.index({ userId: 1, createdAt: -1 });
PostSchema.index({ hashtags: 1 });

export default models.Post || mongoose.model("Post", PostSchema);
