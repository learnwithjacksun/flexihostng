import mongoose from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI;

type Cache = { conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null };

const globalWithMongoose = globalThis as typeof globalThis & { _mongoose?: Cache };
const cached: Cache = (globalWithMongoose._mongoose ??= { conn: null, promise: null });

export async function connectDB() {
  if (!MONGODB_URI) throw new Error("Please define the MONGODB_URI environment variable");
  if (cached.conn) return cached.conn;
  cached.promise ??= mongoose.connect(MONGODB_URI, { bufferCommands: false });
  try {
    cached.conn = await cached.promise;
  } catch (err) {
    cached.promise = null; // don't keep a failed attempt: the next request tries again
    throw err;
  }
  return cached.conn;
}
