import { ragIngestionWorker } from './workers/rag-ingestion.worker.js';
import { startOutboxDispatcher } from './outbox/outbox-dispatcher.js';

import { ragIngestionQueue } from '@marketplace/queue';
import { prisma } from './config/database.js';

const abortController = new AbortController();

let shuttingDown = false;

const shutdown = async (signal: string) => {
  if (shuttingDown) return;

  shuttingDown = true;

  console.info(`Received ${signal}. Shutting down worker...`);

  // Stop the dispatcher from claiming new events.
  abortController.abort();

  try {
    // Wait for the dispatcher to finish its current operation.
    await dispatcherPromise;

    // Stop accepting jobs and wait for active jobs to finish.
    await ragIngestionWorker.close();

    // Close the Queue producer connection.
    await ragIngestionQueue.close();

    // Close the worker's database connection.
    await prisma.$disconnect();

    console.info('Worker shutdown completed');
    process.exit(0);
  } catch (error) {
    console.error('Worker shutdown failed', error);
    process.exit(1);
  }
};

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

const main = async () => {
  console.info('Starting MemoMind worker application...');

  await ragIngestionWorker.waitUntilReady();

  console.info('BullMQ worker connected');

  dispatcherPromise = startOutboxDispatcher(
    abortController.signal,
  );

  await dispatcherPromise;
};

let dispatcherPromise: Promise<void> = Promise.resolve();

main().catch((error) => {
  console.error('Worker application failed to start', error);
  void shutdown('STARTUP_ERROR');
});