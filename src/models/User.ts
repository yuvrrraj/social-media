import mongoose, { Schema, models } from "mongoose";

const UserSchema = new Schema({
  firebaseUid: { type: String, required: true, unique: true },
  username: { type: String, required: true, unique: true },
  email: { type: String, required: true, unique: true },
  name: String,
  bio: String,
  avatar: String,
  coverImage: String,
  followers: [{ type: Schema.Types.ObjectId, ref: "User" }],
  following: [{ type: Schema.Types.ObjectId, ref: "User" }],
  isVerified: { type: Boolean, default: false },
}, { timestamps: true });

export default models.User || mongoose.model("User", UserSchema);
