import mongoose, { Schema, models } from "mongoose";

const MessageSchema = new Schema({
  chatId: { type: Schema.Types.ObjectId, required: true },
  senderId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  text: String,
  mediaUrl: String,
  seen: { type: Boolean, default: false },
}, { timestamps: true });

MessageSchema.index({ chatId: 1, createdAt: -1 });

export default models.Message || mongoose.model("Message", MessageSchema);
