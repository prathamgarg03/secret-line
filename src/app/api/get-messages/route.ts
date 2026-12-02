import { getServerSession } from "next-auth";
import { authOptions } from "../auth/[...nextauth]/options";
import dbConnect from "@/lib/dbConnect";
import { getMessagesPage } from "@/lib/messages";
import { User } from "next-auth";

/**
 * GET /api/get-messages?limit=24&cursor=<nextCursor>&order=desc|asc&q=<search>
 * Returns one page of the signed-in user's notes, plus `nextCursor` (null on the
 * last page) and `total` (all notes in the inbox, ignoring the search).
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

    try {
        const page = await getMessagesPage(user._id as string, {
            limit: Number(params.get("limit")) || undefined,
            cursor: params.get("cursor"),
            order: params.get("order") === "asc" ? "asc" : "desc",
            q: params.get("q") ?? undefined,
        })
        return Response.json({ success: true, ...page }, { status: 200 })
    } catch (error) {
        console.error(error)
        return Response.json({
            success: false,
            message: "Error fetching messages"
        }, { status: 500 })
    }
}
