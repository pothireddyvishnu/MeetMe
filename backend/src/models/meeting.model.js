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
    visitId: { type: String },
    hostName: String,
    joinedAt: { type: Date, default: Date.now, required: true },
});

meetingSchema.index({ userId: 1, visitId: 1 }, {
    unique: true,
    partialFilterExpression: { visitId: { $exists: true } },
});
meetingSchema.index({ meetingCode: 1 });

const Meeting = mongoose.model("Meeting", meetingSchema);
export { Meeting };
