import mongoose, { Schema, Types } from "mongoose";

export interface MessageDoc {
    _id: Types.ObjectId
    userId: Types.ObjectId
    content: string
    createdAt: Date
}

// Messages live in their own collection rather than as an array inside each user.
// Reads, sends and deletes then touch only the rows involved, and inbox size is no
// longer capped by MongoDB's 16 MB document limit.
const MessageSchema = new Schema<MessageDoc>({
    userId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    content: {
        type: String,
        required: true
    },
    createdAt: {
        type: Date,
        required: true,
        default: Date.now
    }
})

// Serves every inbox query: one user's notes in either date order, with _id as the
// tie-breaker that the pagination cursor relies on.
MessageSchema.index({ userId: 1, createdAt: -1, _id: -1 })

const MessageModel = (mongoose.models.Message as mongoose.Model<MessageDoc>) ||
    mongoose.model<MessageDoc>("Message", MessageSchema)

export default MessageModel
