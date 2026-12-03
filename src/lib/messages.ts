import mongoose from "mongoose";
import MessageModel from "@/model/Message";
import { MESSAGES_PAGE_SIZE, type Message } from "@/types/Message";

const MAX_LIMIT = 100

export type MessagesPage = {
    messages: Message[]
    /** All notes in the inbox, ignoring any search. */
    total: number
    /** Pass back as `cursor` for the next page; null on the last page. */
    nextCursor: string | null
}

type PageOptions = {
    limit?: number
    cursor?: string | null
    order?: "asc" | "desc"
    q?: string
}

// Keyset cursor "<createdAtMs>_<messageId>": stable across deletes and new arrivals,
// unlike an offset, so pages never skip or repeat a note.
function encodeCursor(m: { createdAt: Date, _id: unknown }) {
    return `${m.createdAt.getTime()}_${String(m._id)}`
}

function decodeCursor(cursor: string | null | undefined) {
    if (!cursor) return null
    const [ms, id] = cursor.split("_")
    const time = Number(ms)
    if (!Number.isFinite(time) || !mongoose.Types.ObjectId.isValid(id)) return null
    return { createdAt: new Date(time), _id: new mongoose.Types.ObjectId(id) }
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/** One page of a user's notes, served from the { userId, createdAt, _id } index. */
export async function getMessagesPage(userId: string, options: PageOptions = {}): Promise<MessagesPage> {
    const limit = Math.min(Math.max(Number(options.limit) || MESSAGES_PAGE_SIZE, 1), MAX_LIMIT)
    const dir = options.order === "asc" ? 1 : -1
    const q = (options.q ?? "").trim().slice(0, 100)
    const cursor = decodeCursor(options.cursor)
    const owner = new mongoose.Types.ObjectId(userId)

    const filter: Record<string, unknown> = { userId: owner }
    if (q) filter.content = { $regex: escapeRegex(q), $options: "i" }
    if (cursor) {
        const cmp = dir === -1 ? "$lt" : "$gt"
        filter.$or = [
            { createdAt: { [cmp]: cursor.createdAt } },
            { createdAt: cursor.createdAt, _id: { [cmp]: cursor._id } },
        ]
    }

    // Fetch limit + 1 to learn whether another page exists.
    const [rows, total] = await Promise.all([
        MessageModel.find(filter, { content: 1, createdAt: 1 })
            .sort({ createdAt: dir, _id: dir })
            .limit(limit + 1)
            .lean(),
        MessageModel.countDocuments({ userId: owner }),
    ])

    const hasMore = rows.length > limit
    const page = hasMore ? rows.slice(0, limit) : rows

    return {
        messages: page.map((m) => ({
            _id: String(m._id),
            content: m.content,
            createdAt: m.createdAt.toISOString(),
        })),
        total,
        nextCursor: hasMore ? encodeCursor(page[page.length - 1]) : null,
    }
}
