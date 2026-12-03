/** A note as sent to the browser (ids and dates serialized). */
export type Message = {
    _id: string
    content: string
    createdAt: string
}

/** Notes per page, shared by the server-rendered first page and "Load more". */
export const MESSAGES_PAGE_SIZE = 24
