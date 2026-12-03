import { getServerSession } from "next-auth";
import { authOptions } from "../../auth/[...nextauth]/options";
import dbConnect from "@/lib/dbConnect";
import MessageModel from "@/model/Message";
import { User } from "next-auth";
import mongoose from "mongoose";

export async function DELETE(request: Request, {params}:
{params: Promise<{messageid: string}>}) {
    const { messageid: messageId } = await params
    const [session] = await Promise.all([getServerSession(authOptions), dbConnect()])
    const user: User = session?.user as User

    if (!session || !user) {
        return Response.json({
            success: false,
            message: "Not Authenticated"
        }, { status: 401 })
    }

    if (!mongoose.Types.ObjectId.isValid(messageId)) {
        return Response.json({
            success: false,
            message: "Message not found or already deleted"
        }, { status: 404 })
    }

    try {
        // Scoped to the signed-in user, so nobody can delete someone else's note.
        const result = await MessageModel.deleteOne({ _id: messageId, userId: user._id })
        if(result.deletedCount === 0) {
            return Response.json({
                success: false,
                message: "Message not found or already deleted"
            }, { status: 404 })
        }
        return Response.json({
            success: true,
            message: "Message deleted successfully"
        }, { status: 200 })
    } catch(error) {
        console.error(error)
        return Response.json({
            success: false,
            message: "Error deleting message"
        }, { status: 500 })
    }
}
