import { getServerSession } from "next-auth";
import { authOptions } from "../auth/[...nextauth]/options";
import dbConnect from "@/lib/dbConnect";
import UserModel from "@/model/User";
import { User } from "next-auth";

export async function POST(request: Request) {
    const [session, body] = await Promise.all([
        getServerSession(authOptions),
        request.json(),
        dbConnect(),
    ])
    const user: User = session?.user as User

    if(!session || !session.user) {
        return Response.json({
            success: false,
            message: "Not Authenticated"
        }, { status: 401 })
    }

    try {
        // updateOne instead of findByIdAndUpdate: no document is read back, and the
        // response no longer ships the password hash and every message to the client.
        const result = await UserModel.updateOne(
            { _id: user._id },
            { $set: { isAcceptingMessage: body.acceptMessage } }
        )

        if(result.matchedCount === 0) {
            return Response.json({
                success: false,
                message: "Failed to update user to accept messages"
            }, { status: 401 })
        }

        return Response.json({
            success: true,
            message: "Message acceptance status updated successfully",
        }, { status: 200 })

    } catch(error) {
        console.error("Failed to update user to accept messages", error)
        return Response.json({
            success: false,
            message: "Failed to update user to accept messages"
        }, { status: 500 })
    }
}

export async function GET() {
    const [session] = await Promise.all([getServerSession(authOptions), dbConnect()])
    const user: User = session?.user as User

    if(!session || !session.user) {
        return Response.json({
            success: false,
            message: "Not Authenticated"
        }, { status: 401 })
    }

    try {
        const foundUser = await UserModel.findById(user._id, { isAcceptingMessage: 1 }).lean()

        if(!foundUser) {
            return Response.json({
                success: false,
                message: "User not found"
            }, { status: 404 })
        }

        return Response.json({
            success: true,
            isAcceptingMessage: foundUser.isAcceptingMessage
        }, { status: 200 })
    } catch (error) {
        console.error("Error in getting message acceptance status", error)
        return Response.json({
            success: false,
            message: "Error in getting message acceptance status"
        }, { status: 500 })
    }
}
