import { randomInt } from "crypto";
import dbConnect from "@/lib/dbConnect";
import UserModel from "@/model/User";
import { hashPassword } from "@/lib/password";
import { signUpSchema } from "@/schemas/signUpSchema";
import { sendverificationEmail } from "@/helpers/sendVerificationEmail";

export async function POST(request: Request) {
    const [body] = await Promise.all([request.json().catch(() => null), dbConnect()])

    const parsed = signUpSchema.safeParse(body)
    if (!parsed.success) {
        return Response.json({
            success: false,
            message: parsed.error.issues[0]?.message ?? "Invalid sign-up details"
        }, { status: 400 })
    }
    const { username, email, password } = parsed.data

    try {
        // Hash on the thread pool while the two lookups are in flight. Both success
        // paths need the hash; only the rejection paths waste it.
        const hashing = hashPassword(password)
        hashing.catch(() => {}) // avoid an unhandled rejection if we return early

        const [existingUserVerifiedByUsername, existingUserByEmail] = await Promise.all([
            UserModel.exists({ username, isVerified: true }),
            UserModel.findOne({ email }).select('-messages'),
        ])
        if(existingUserVerifiedByUsername) {
            return Response.json({
                success: false,
                message: "Username is already taken"
            }, {status: 400})
        }
        if(existingUserByEmail?.isVerified) {
            return Response.json({
                success: false,
                message: "User already exists with this email"
            }, {status: 400})
        }

        const verificationCode = randomInt(100000, 1000000).toString()
        const verficationCodeExpiry = new Date(Date.now() + 3600000)
        const hashedPassword = await hashing

        if(existingUserByEmail) {
            existingUserByEmail.password = hashedPassword
            existingUserByEmail.verificationCode = verificationCode
            existingUserByEmail.verficationCodeExpiry = verficationCodeExpiry
            await existingUserByEmail.save()
        } else {
            await UserModel.create({
                username,
                email,
                password: hashedPassword,
                verificationCode,
                verficationCodeExpiry,
                isVerified: false,
                isAcceptingMessage: true,
                messages: []
            })
        }

        const emailResponse = await sendverificationEmail(email, username, verificationCode)
        if(!emailResponse.success) {
            return Response.json({
                success: false,
                message: emailResponse.message
            }, {status: 500})
        }

        return Response.json({
            success: true,
            message: "User registered successfully. Please verify your email"
        }, {status: 201})
    } catch(error) {
        console.error("Error registering user", error)
        return Response.json({
            success: false,
            message: "Error registering user"
        }, {
            status: 500
        })
    }
}
