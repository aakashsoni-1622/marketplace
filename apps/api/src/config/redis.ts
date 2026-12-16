import { Redis } from 'ioredis';
import { redisConfig } from '@marketplace/queue';

export const redis = new Redis(redisConfig);
