import { getServerSession } from "next-auth";
import { authOptions } from "../../auth/[...nextauth]/options";
import dbConnect from "@/lib/dbConnect";
import UserModel from "@/model/User";
import { User } from "next-auth";
import mongoose from "mongoose";
import { Message } from "@/model/User";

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

    try {
        const upadatedResult = await UserModel.updateOne(
            {
              _id: user._id
            },
            {
                $pull: {
                    messages: {_id: messageId}
                }
            }
        )
        if(upadatedResult.modifiedCount === 0) {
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
        return Response.json({
            success: false,
            message: "Error deleting message"
        }, { status: 500 })
    }

}