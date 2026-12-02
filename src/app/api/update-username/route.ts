import dbConnect from "@/lib/dbConnect"
import UserModel from "@/model/User"

export async function POST(request: Request) {
    await dbConnect()
    const {oldUsername, newUsername} = await request.json()

    try {
        const result = await UserModel.updateOne(
            { username: oldUsername },
            { $set: { username: newUsername } }
        )
        if(result.matchedCount === 0) {
            return Response.json({
                success: false,
                message: "User not found"
            }, { status: 404 })
        }
        return Response.json({
            success: true,
            message: "Username updated successfully"
        }, { status: 200 })
    } catch (error) {
        return Response.json({
            success: false,
            message: "Error updating username"
        }, { status: 500 })
    }
}