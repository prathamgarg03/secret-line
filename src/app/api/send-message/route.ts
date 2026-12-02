import dbConnect from "@/lib/dbConnect";
import UserModel from "@/model/User";

export async function POST(request: Request) {
    const [{ username, content }] = await Promise.all([request.json(), dbConnect()])
    try {
        // Atomic $push in a single round trip. Previously this loaded the full user
        // document (every message ever received) just to append one and save it back.
        const result = await UserModel.updateOne(
            { username, isAcceptingMessage: true },
            { $push: { messages: { content, createdAt: new Date() } } }
        )

        if (result.matchedCount === 0) {
            // Only on the failure path: work out whether the user is missing or paused.
            const exists = await UserModel.exists({ username })
            return exists
                ? Response.json({
                    success: false,
                    message: "User is not accepting messages"
                }, { status: 403 })
                : Response.json({
                    success: false,
                    message: "User not found"
                }, { status: 404 })
        }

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
