import mongoose, { Schema } from "mongoose";

const sessionSchema = new Schema({
    digest: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, required: true, ref: "User" },
    expiresAt: { type: Date, required: true, expires: 0 },
});

export const Session = mongoose.model("Session", sessionSchema);
