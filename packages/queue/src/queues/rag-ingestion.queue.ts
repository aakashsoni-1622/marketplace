import { Queue } from 'bullmq';

import type { RagIngestionJob } from '../jobs/rag-ingestion.types.js';
import { redisConfig } from '../config/redis.config.js';

export const RAG_INGESTION_QUEUE = 'rag-ingestion';

export const ragIngestionQueue = new Queue<RagIngestionJob>(
  RAG_INGESTION_QUEUE,
  {
    connection: redisConfig,

    defaultJobOptions: {
      attempts: 5,

      backoff: {
        type: 'exponential',
        delay: 2000,
      },

      removeOnComplete: {
        age: 24 * 60 * 60,
        count: 1000,
      },

      removeOnFail: {
        age: 7 * 24 * 60 * 60,
      },
    },
  },
);