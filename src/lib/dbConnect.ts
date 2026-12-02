import mongoose from "mongoose";

// Cache the connection promise on globalThis so it survives dev HMR reloads and is
// shared by concurrent requests on a warm serverless instance. Without this, every
// request that arrives before the first connect resolves opens its own connection.
const globalForMongoose = globalThis as unknown as {
    mongooseConn?: Promise<typeof mongoose>
}

async function dbConnect(): Promise<void> {
    if (mongoose.connection.readyState === 1) return

    if (!globalForMongoose.mongooseConn) {
        globalForMongoose.mongooseConn = mongoose
            .connect(process.env.MONGODB_URI || "", { maxPoolSize: 10 })
            .catch((error) => {
                // Let the next request retry instead of killing the process.
                globalForMongoose.mongooseConn = undefined
                throw error
            })
    }
    await globalForMongoose.mongooseConn
}

export default dbConnect
