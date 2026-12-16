import { Worker } from 'bullmq';

import {
  RAG_INGESTION_QUEUE,
  redisConfig,
} from '@marketplace/queue';

import type {
  RagIngestionJob,
} from '@marketplace/queue';

import {
  processRagIngestion,
} from '../processors/rag-ingestion.processor.js';

export const ragIngestionWorker = new Worker<RagIngestionJob>(
  RAG_INGESTION_QUEUE,
  processRagIngestion,
  {
    connection: redisConfig,

    // Per worker process, not global concurrency.
    concurrency: 3,

    lockDuration: 60_000,
    stalledInterval: 30_000,
    maxStalledCount: 2,
  },
);

ragIngestionWorker.on('ready', () => {
  console.info('RAG ingestion worker is ready');
});

ragIngestionWorker.on('active', (job) => {
  console.info('RAG ingestion job active', {
    jobId: job.id,
    noteId: job.data.noteId,
  });
});

ragIngestionWorker.on('completed', (job, result) => {
  console.info('RAG ingestion job completed', {
    jobId: job.id,
    noteId: job.data.noteId,
    result,
  });
});

ragIngestionWorker.on('failed', (job, error) => {
  console.error('RAG ingestion job failed', {
    jobId: job?.id,
    noteId: job?.data.noteId,
    attemptsMade: job?.attemptsMade,
    error: error.message,
  });
});

ragIngestionWorker.on('stalled', (jobId) => {
  console.warn('RAG ingestion job stalled', { jobId });
});

ragIngestionWorker.on('error', (error) => {
  console.error('RAG worker infrastructure error', error);
});