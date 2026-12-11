import mongoose, { Schema } from "mongoose";

const roomSchema = new Schema({
    code: { type: String, required: true, unique: true },
    ownerUserId: { type: Schema.Types.ObjectId, ref: "User" },
    ownerGuest: String,
    hostName: String,
});

export const Room = mongoose.model("Room", roomSchema);
