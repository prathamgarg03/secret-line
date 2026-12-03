import dbConnect from "@/lib/dbConnect";
import UserModel from "@/model/User";
import MessageModel from "@/model/Message";
import { messageSchema } from "@/schemas/messageSchema";

export async function POST(request: Request) {
    const [body] = await Promise.all([request.json().catch(() => null), dbConnect()])

    const parsed = messageSchema.safeParse(body)
    if (!parsed.success || typeof body?.username !== "string") {
        return Response.json({
            success: false,
            message: parsed.error?.issues[0]?.message ?? "Invalid message"
        }, { status: 400 })
    }

    try {
        const user = await UserModel.findOne({ username: body.username }, { isAcceptingMessage: 1 }).lean()
        if (!user) {
            return Response.json({
                success: false,
                message: "User not found"
            }, { status: 404 })
        }
        if (!user.isAcceptingMessage) {
            return Response.json({
                success: false,
                message: "User is not accepting messages"
            }, { status: 403 })
        }

        await MessageModel.create({ userId: user._id, content: parsed.data.content })

        return Response.json({
            success: true,
            message: "Message sent successfully"
        }, { status: 200 })

    } catch (error) {
        console.error(error)
        return Response.json({
            success: false,
            message: "Error in sending message"
        }, { status: 500 })
    }
}
