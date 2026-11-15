import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import path from 'path';
import { fileURLToPath } from 'url';
import { env } from './env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
let memoryServer = null;

export async function connectDB() {
  mongoose.set('strictQuery', true);
  if (env.mongoUri) {
    await mongoose.connect(env.mongoUri);
    console.log('[db] connected to configured MongoDB');
    return;
  }
  memoryServer = await MongoMemoryServer.create({
    instance: {
      dbPath: path.resolve(__dirname, '../../.data'),
      storageEngine: 'wiredTiger',
    },
  });
  await mongoose.connect(memoryServer.getUri('linkup'));
  console.log('[db] embedded MongoDB started (persistent at server/.data)');
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
}
