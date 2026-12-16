import {
  ragIngestionQueue,
  ragIngestionPayloadSchema,
} from '@marketplace/queue';

import { outboxRepository } from '../config/database.js';

const BATCH_SIZE = 20;
const LEASE_DURATION_MS = 60_000;
const IDLE_POLL_INTERVAL_MS = 2_000;

const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export const startOutboxDispatcher = async (
  signal: AbortSignal,
): Promise<void> => {
  console.info('Outbox dispatcher started');

  while (!signal.aborted) {
    try {
      const events = await outboxRepository.claimPendingEvents({
        batchSize: BATCH_SIZE,
        leaseDurationMs: LEASE_DURATION_MS,
      });

      if (events.length === 0) {
        await sleep(IDLE_POLL_INTERVAL_MS);
        continue;
      }

      for (const event of events) {
        if (signal.aborted) break;

        try {
          if (event.eventType !== 'NOTE_INDEX_REQUESTED') {
            throw new Error(
              `Unsupported outbox event type: ${event.eventType}`,
            );
          }

          const payload = ragIngestionPayloadSchema.parse(
            event.payload,
          );

          await ragIngestionQueue.add(
            'index-note',
            {
              ...payload,
              eventId: event.eventId,
            },
            {
              // Stable ID makes repeated publishing deduplicable
              // while the original BullMQ job is retained.
              jobId: `rag-${event.eventId}`,
            },
          );

          await outboxRepository.markPublished(event.eventId);

          console.info('Outbox event published', {
            eventId: event.eventId,
            noteId: payload.noteId,
            expectedVersion: payload.expectedVersion,
          });
        } catch (error) {
          const message =
            error instanceof Error ? error.message : 'Unknown error';

          console.error('Outbox event dispatch failed', {
            eventId: event.eventId,
            error: message,
          });

          await outboxRepository.releaseForRetry(
            event.eventId,
            message,
          );
        }
      }
    } catch (error) {
      console.error('Outbox dispatcher iteration failed', error);
      await sleep(IDLE_POLL_INTERVAL_MS);
    }
  }

  console.info('Outbox dispatcher stopped');
};
