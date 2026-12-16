import { UnrecoverableError } from 'bullmq';

import {
  ragIngestionJobSchema,
} from '@marketplace/queue';

import type {
  RagIngestionJob,
} from '@marketplace/queue';

import type {
  Job,
} from 'bullmq';

import {
  ragIngestionService,
} from '../dependencies/rag-ingestion.dependencies.js';

export const processRagIngestion = async (
  job: Job<RagIngestionJob>,
) => {
  // Step 1: Validate the job payload.
  const parsed = ragIngestionJobSchema.safeParse(job.data);

  if (!parsed.success) {
    throw new UnrecoverableError(
      `Invalid RAG ingestion job: ${parsed.error.message}`,
    );
  }

  const payload = parsed.data;

  console.info('Starting RAG ingestion', {
    jobId: job.id,
    eventId: payload.eventId,
    noteId: payload.noteId,
    userId: payload.userId,
    expectedVersion: payload.expectedVersion,
    attempt: job.attemptsMade + 1,
  });

  // Step 2: Execute ingestion for the exact requested version.
  const outcome = await ragIngestionService.ingestNote(
    payload.userId,
    payload.noteId,
    payload.expectedVersion,
  );

  // Step 3: Log the actual outcome.
  switch (outcome.status) {
    case 'COMPLETED':
      console.info('RAG ingestion completed', {
        jobId: job.id,
        ...outcome.result,
      });
      break;

    case 'ALREADY_INDEXED':
      console.info('RAG note version already indexed', {
        jobId: job.id,
        noteId: outcome.noteId,
        indexedVersion: outcome.indexedVersion,
      });
      break;

    case 'SKIPPED':
      console.info('RAG ingestion skipped', {
        jobId: job.id,
        noteId: outcome.noteId,
        reason: outcome.reason,
      });
      break;
  }

  // Returning successfully tells BullMQ the job completed.
  // SKIPPED is a successful business outcome, not a failed job.
  return outcome;
};