import mongoose, { Schema, models } from "mongoose";

const MessageSchema = new Schema({
  conversationId: { type: String, required: true, index: true },
  senderId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  text: { type: String, required: true },
  seen: { type: Boolean, default: false },
}, { timestamps: true });

export default models.Message || mongoose.model("Message", MessageSchema);
