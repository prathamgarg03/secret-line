import { hash, verify } from "@node-rs/bcrypt";

// Native bcrypt (Rust, via N-API). Same algorithm, cost and $2b$ hash format as the
// bcryptjs it replaces, so existing password hashes keep verifying. The difference is
// that the work runs on libuv's thread pool instead of blocking the JS event loop, so
// concurrent logins/sign-ups hash in parallel rather than queueing behind each other.
const BCRYPT_COST = 10

export const hashPassword = (password: string) => hash(password, BCRYPT_COST)

export const verifyPassword = (password: string, passwordHash: string) =>
    verify(password, passwordHash)
