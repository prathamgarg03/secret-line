import dbConnect from "@/lib/dbConnect"
import UserModel from "@/model/User"
import { hashPassword, verifyPassword } from "@/lib/password"

export async function POST(request: Request) {
    await dbConnect()
    const { oldPassword, newPassword, username } = await request.json()
    try {
        const user = await UserModel.findOne({ username }).select('-messages').exec()
        if (!user) {
            return Response.json({
                success: false,
                message: "User not found"
            }, { status: 404 })
        }
        const isPasswordCorrect = await verifyPassword(oldPassword, user.password)
        if (!isPasswordCorrect) {
            return Response.json({
                success: false,
                message: "The current password you entered is incorrect. Please try again."
            }, { status: 403 })
        }

        const hashedPassword = await hashPassword(newPassword)
        user.password = hashedPassword;
        const updatedUser = await user.save();
        if (updatedUser) {
            return Response.json({
                success: true,
                message: "Password updated successfully"
            }, { status: 200 })
        }
    } catch (error) {
        return Response.json({
            success: false,
            message: "Error updating username"
        }, { status: 500 })
    }
}