import { getServerSession } from "next-auth";
import { authOptions } from "../auth/[...nextauth]/options";
import dbConnect from "@/lib/dbConnect";
import UserModel from "@/model/User";
import { User } from "next-auth";
import mongoose from "mongoose";

const DEFAULT_LIMIT = 24
const MAX_LIMIT = 100

// Keyset cursor "<createdAtMs>_<messageId>": stable across deletes and new arrivals,
// unlike an offset, so pages never skip or repeat a message.
function encodeCursor(m: { createdAt: Date, _id: unknown }) {
    return `${new Date(m.createdAt).getTime()}_${String(m._id)}`
}

function decodeCursor(cursor: string | null) {
    if (!cursor) return null
    const [ms, id] = cursor.split("_")
    const time = Number(ms)
    if (!Number.isFinite(time) || !mongoose.Types.ObjectId.isValid(id)) return null
    return { createdAt: new Date(time), _id: new mongoose.Types.ObjectId(id) }
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/**
 * GET /api/get-messages?limit=24&cursor=<nextCursor>&order=desc|asc&q=<search>
 * Returns one page of the signed-in user's messages, plus `nextCursor` (null on the
 * last page) and `total` (all messages in the inbox, ignoring the search).
 */
export async function GET(request: Request) {
    const [session] = await Promise.all([getServerSession(authOptions), dbConnect()])
    const user: User = session?.user as User

    if (!session || !user) {
        return Response.json({
            success: false,
            message: "Not authenticated"
        }, { status: 401 })
    }

    const params = new URL(request.url).searchParams
    const limit = Math.min(Math.max(Number(params.get("limit")) || DEFAULT_LIMIT, 1), MAX_LIMIT)
    const dir = params.get("order") === "asc" ? 1 : -1
    const q = (params.get("q") ?? "").trim().slice(0, 100)
    const cursor = decodeCursor(params.get("cursor"))

    const conditions: object[] = []
    if (q) {
        conditions.push({ $regexMatch: { input: "$$m.content", regex: escapeRegex(q), options: "i" } })
    }
    if (cursor) {
        const cmp = dir === -1 ? "$lt" : "$gt"
        conditions.push({
            $or: [
                { [cmp]: ["$$m.createdAt", cursor.createdAt] },
                {
                    $and: [
                        { $eq: ["$$m.createdAt", cursor.createdAt] },
                        { [cmp]: ["$$m._id", cursor._id] },
                    ]
                },
            ]
        })
    }

    try {
        // Filter, sort and slice inside MongoDB so only one page crosses the wire.
        // Fetch limit + 1 to learn whether another page exists.
        const [result] = await UserModel.aggregate<{
            total: number,
            page: { _id: mongoose.Types.ObjectId, content: string, createdAt: Date }[]
        }>([
            { $match: { _id: new mongoose.Types.ObjectId(user._id) } },
            {
                $project: {
                    _id: 0,
                    total: { $size: { $ifNull: ["$messages", []] } },
                    page: {
                        $slice: [
                            {
                                $sortArray: {
                                    input: {
                                        $filter: {
                                            input: { $ifNull: ["$messages", []] },
                                            as: "m",
                                            cond: conditions.length ? { $and: conditions } : true,
                                        }
                                    },
                                    sortBy: { createdAt: dir, _id: dir },
                                }
                            },
                            limit + 1,
                        ]
                    },
                }
            },
        ])

        if (!result) {
            return Response.json({
                success: false,
                message: "User not found"
            }, { status: 404 })
        }

        const hasMore = result.page.length > limit
        const messages = hasMore ? result.page.slice(0, limit) : result.page

        return Response.json({
            success: true,
            messages,
            total: result.total,
            nextCursor: hasMore ? encodeCursor(messages[messages.length - 1]) : null,
        }, { status: 200 })

    } catch (error) {
        console.error(error)
        return Response.json({
            success: false,
            message: "Error fetching messages"
        }, { status: 500 })
    }
}
