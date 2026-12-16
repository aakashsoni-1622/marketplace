import { Redis } from 'ioredis';
import { redisConfig } from '../config/redis.config.js';

export const createRedisConnection = () => {
  return new Redis(redisConfig);
};
