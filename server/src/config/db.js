import mongoose from 'mongoose';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverDir = path.resolve(__dirname, '../..');
const workspaceDir = path.resolve(__dirname, '../../..');

// Load env from server/.env and root .env
dotenv.config({ path: path.join(serverDir, '.env') });
dotenv.config({ path: path.join(workspaceDir, '.env') });

process.env.MONGOMS_DOWNLOAD_DIR = path.join(workspaceDir, '.mongodb-binaries');

let memoryServer = null;
let dbMode = 'disconnected';

export const getDbStatus = () => ({
  connected: mongoose.connection.readyState === 1,
  mode: mongoose.connection.readyState === 1 ? dbMode : 'disconnected',
});

export const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return;
  }

  const primaryUri = process.env.MONGODB_URI;
  const allowMemoryFallback =
    process.env.VERCEL !== '1' && process.env.DISABLE_MEMORY_DB !== 'true';

  if (primaryUri) {
    try {
      const maskedUri = primaryUri.replace(/:([^@]+)@/, ':****@');
      console.log(`[DB] Connecting to MongoDB: ${maskedUri}...`);
      await mongoose.connect(primaryUri, {
        serverSelectionTimeoutMS: 10000,
      });
      dbMode = primaryUri.includes('mongodb+srv') ? 'atlas' : 'mongodb';
      console.log(`[DB] Successfully connected (${dbMode})!`);
      return;
    } catch (err) {
      console.error(`[DB] Primary MongoDB connection failed (${err.message}).`);
      if (!allowMemoryFallback) {
        throw err;
      }
      console.warn('[DB] Falling back to In-Memory MongoDB for local development...');
    }
  } else if (!allowMemoryFallback) {
    throw new Error('MONGODB_URI is required when in-memory fallback is disabled.');
  }

  // Fallback to MongoMemoryServer for offline/local development
  try {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create({
      instance: {
        dbName: 'campuscircle',
      },
    });
    const memUri = memoryServer.getUri();
    await mongoose.connect(memUri);
    dbMode = 'memory';
    console.log(`[DB] Connected to In-Memory MongoDB at: ${memUri}`);
  } catch (memErr) {
    dbMode = 'disconnected';
    console.error('[DB] Failed to start in-memory MongoDB:', memErr.message);
    throw memErr;
  }
};

export const closeDB = async () => {
  await mongoose.disconnect();
  dbMode = 'disconnected';
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
};
