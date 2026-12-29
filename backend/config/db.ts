import fs from 'fs';
import mongoose from 'mongoose';
import { env, sanitizeErrorMessage } from './env';

export type StorageMode = 'mongodb' | 'in-memory';

let activeStorageMode: StorageMode = 'in-memory';

export function getStorageMode(): StorageMode {
  return activeStorageMode;
}

export async function connectDatabase(): Promise<StorageMode> {
  fs.mkdirSync(env.UPLOAD_DIR, { recursive: true });

  if (!env.MONGODB_URI) {
    activeStorageMode = 'in-memory';
    console.warn(
      '[SYNCSPACE] Development fallback active: MONGODB_URI is not set. Using clearly labelled IN-MEMORY development database (data resets when the server restarts). Set MONGODB_URI to connect MongoDB Atlas.'
    );
    return activeStorageMode;
  }

  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(env.MONGODB_URI, {
      dbName: env.MONGODB_DB_NAME,
      serverSelectionTimeoutMS: 5000,
    });
    activeStorageMode = 'mongodb';
    console.info(`[SYNCSPACE] Connected to MongoDB database "${env.MONGODB_DB_NAME}" via Mongoose.`);
    return activeStorageMode;
  } catch (err) {
    const rawMessage = err instanceof Error ? err.message : 'Unknown connection error';
    console.warn(
      `[SYNCSPACE] MongoDB connection unavailable (${sanitizeErrorMessage(rawMessage)}). Falling back to IN-MEMORY development database (data resets when the server restarts).`
    );
    activeStorageMode = 'in-memory';
    return activeStorageMode;
  }
}
