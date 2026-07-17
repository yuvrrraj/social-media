import mongoose, { Schema, models } from "mongoose";

const CommentSchema = new Schema({
  postId: { type: Schema.Types.ObjectId, required: true },
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  text: { type: String, required: true },
  likes: { type: Number, default: 0 },
  parentId: { type: Schema.Types.ObjectId, default: null },
}, { timestamps: true });

export default models.Comment || mongoose.model("Comment", CommentSchema);
