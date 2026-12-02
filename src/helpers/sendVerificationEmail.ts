import { resend } from "@/lib/resend";
import VerificationEmail from "../../emails/VerificationEmail";
import { ApiResponse } from "@/types/ApiResponse";

export async function sendverificationEmail(
    email: string,
    username: string,
    verificationCode: string
): Promise<ApiResponse> {
    try {
        const { error } = await resend.emails.send({
            from: 'secret-line@prathamgarg.com',
            to: email,
            subject: "Secret Line | Verification Code",
            react: VerificationEmail({ username, otp: verificationCode }),
          });
        // The SDK reports API failures (bad key, unverified domain, rate limit) via
        // `error` rather than throwing, so check it before claiming success.
        if (error) {
            console.error("Error sending verification email", error)
            return {success: false, message: "Failed to send verification email"}
        }
        return {success: true, message: "Verification email sent successfully"}
    } catch (emailError) {
        console.error("Error sending verification email", emailError)
        return {success: false, message: "Failed to send verification email"}
    }
}
