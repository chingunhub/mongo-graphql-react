import mongoose from 'mongoose';
import { httpGraphQL } from '@forge/kit';
import { startServer } from './server/index';

// Try asking for { projects { key } } after the first request works.
const query = '{ __typename }';
const mongoUri = process.env.FORGE_SANDBOX_URI!;
console.log('Before boot • connected?', mongoose.connection.readyState === 1);
const app = await startServer({ port: 0, mongoUri });
try {
  console.log('After boot • connected?', mongoose.connection.readyState === 1);
  const { status, body } = await httpGraphQL(app.url, query);
  console.log('HTTP', status, body);
} finally {
  await app.stop();
  console.log('After stop • connected?', mongoose.connection.readyState === 1);
  const scratch = await mongoose.createConnection(mongoUri).asPromise();
  try {
    await scratch.dropDatabase();
  } finally {
    await scratch.close();
  }
}
