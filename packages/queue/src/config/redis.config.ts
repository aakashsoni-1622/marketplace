import type { RedisOptions } from 'bullmq';

import { env } from './env.js';

const redisUrl = env.REDIS_URL;

const host = new URL(redisUrl).hostname;
const port = parseInt(new URL(redisUrl).port) || 6379;

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('Invalid REDIS_PORT');
}

export const redisConfig: RedisOptions = {
  host,
  port,
  password: new URL(redisUrl).password || undefined,
  maxRetriesPerRequest: null,
  enableReadyCheck: true,
};
