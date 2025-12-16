import { Schema } from "mongoose";
import mongoose from "mongoose";

const meetingSchema = new Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true,
    },
    meetingCode: { type: String, required: true },
    joinedAt: { type: Date, default: Date.now, required: true },
});

const Meeting = mongoose.model("Meeting", meetingSchema);
export { Meeting };
