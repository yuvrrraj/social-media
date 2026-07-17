import mongoose, { Schema, models } from "mongoose";

const PostSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  caption: String,
  images: [String],
  likes: { type: Number, default: 0 },
  likedBy: [{ type: Schema.Types.ObjectId, ref: "User" }],
  hashtags: [String],
  location: String,
  isArchived: { type: Boolean, default: false },
}, { timestamps: true });

PostSchema.index({ userId: 1, createdAt: -1 });
PostSchema.index({ hashtags: 1 });

export default models.Post || mongoose.model("Post", PostSchema);
