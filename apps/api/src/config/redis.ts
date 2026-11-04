import { env } from './env.js';
import { getLogger } from '../shared/requestContext.js';
import {Redis} from 'ioredis';

const redisUrl = env.REDIS_URL;
export const redis = new Redis({
  host: new URL(redisUrl).hostname,
  port: parseInt(new URL(redisUrl).port) || 6379,
  maxRetriesPerRequest: 3,
});

const log = getLogger();
redis.on('connect', () => {
  log.info('Redis connected successfully');
});

redis.on('error', (error:Error) => {
  log.error({ error }, 'Redis connection error');
});