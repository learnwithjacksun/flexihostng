import { createReadStream, createWriteStream } from "node:fs";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import { GridFSBucket, MongoClient, type Db } from "mongodb";

/**
 * Keeps the WhatsApp Web login (a zip made by RemoteAuth) in MongoDB GridFS, so a restart on Render
 * doesn't need a new QR scan. Implements whatsapp-web.js's RemoteAuth `Store`.
 * (wwebjs-mongo can't be used: it reads the zip from the working folder, RemoteAuth writes it to dataPath.)
 */
export class MongoSessionStore {
  private db?: Db;

  constructor(
    private uri: string,
    /** RemoteAuth's dataPath, where it writes `<session>.zip`. */
    private dataPath: string,
  ) {}

  private async bucket(session: string) {
    if (!this.db) {
      const client = new MongoClient(this.uri, { serverSelectionTimeoutMS: 15_000 });
      await client.connect();
      this.db = client.db(); // the database named in the connection string
    }
    return new GridFSBucket(this.db, { bucketName: `whatsapp-${session}` });
  }

  async sessionExists({ session }: { session: string }) {
    const files = await (await this.bucket(session)).find({ filename: `${session}.zip` }).limit(1).toArray();
    return files.length > 0;
  }

  async save({ session }: { session: string }) {
    const bucket = await this.bucket(session);
    const name = `${session}.zip`;
    await pipeline(createReadStream(join(this.dataPath, name)), bucket.openUploadStream(name));
    // Keep only the newest copy.
    const all = await bucket.find({ filename: name }).sort({ uploadDate: -1 }).toArray();
    for (const old of all.slice(1)) await bucket.delete(old._id);
  }

  async extract({ session, path }: { session: string; path: string }) {
    const bucket = await this.bucket(session);
    await pipeline(bucket.openDownloadStreamByName(`${session}.zip`), createWriteStream(path));
  }

  async delete({ session }: { session: string }) {
    const bucket = await this.bucket(session);
    for (const f of await bucket.find({ filename: `${session}.zip` }).toArray()) await bucket.delete(f._id);
  }
}
