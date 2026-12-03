import type { Message } from "@/types/Message"

export interface ApiResponse{
    success: boolean
    message: string
    isAcceptingMessage?: boolean
    messages?: Array<Message>
    /** get-messages: total messages in the inbox, ignoring any search. */
    total?: number
    /** get-messages: pass back as `cursor` for the next page; null on the last page. */
    nextCursor?: string | null
}
