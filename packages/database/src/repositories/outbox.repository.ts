import type { PrismaClient } from '../generated/prisma/client.js';

export interface OutboxEventRecord {
  eventId: string;
  eventType: string;
  payload: unknown;
  attempts: number;
}

export interface OutboxRepository {
  claimPendingEvents(input: {
    batchSize: number;
    leaseDurationMs: number;
  }): Promise<OutboxEventRecord[]>;

  markPublished(eventId: string): Promise<void>;

  releaseForRetry(
    eventId: string,
    errorMessage: string,
  ): Promise<void>;
}

class PrismaOutboxRepository implements OutboxRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async claimPendingEvents(input: {
    batchSize: number;
    leaseDurationMs: number;
  }): Promise<OutboxEventRecord[]> {
    const { batchSize, leaseDurationMs } = input;

    return this.prisma.$transaction(async (tx) => {
      const events = await tx.$queryRaw<OutboxEventRecord[]>`
        WITH candidates AS (
          SELECT event_id
          FROM outbox_events
          WHERE
            status = 'PENDING'
            OR (
              status = 'PROCESSING'
              AND locked_at <
                NOW() - (${leaseDurationMs} * INTERVAL '1 millisecond')
            )
          ORDER BY created_at ASC
          LIMIT ${batchSize}
          FOR UPDATE SKIP LOCKED
        )
        UPDATE outbox_events AS events
        SET
          status = 'PROCESSING',
          locked_at = NOW(),
          attempts = events.attempts + 1,
          updated_at = NOW()
        FROM candidates
        WHERE events.event_id = candidates.event_id
        RETURNING
          events.event_id AS "eventId",
          events.event_type AS "eventType",
          events.payload AS "payload",
          events.attempts AS "attempts"
      `;

      return events;
    });
  }

  async markPublished(eventId: string): Promise<void> {
    await this.prisma.outboxEvent.updateMany({
      where: {
        eventId,
        status: 'PROCESSING',
      },
      data: {
        status: 'PUBLISHED',
        publishedAt: new Date(),
        lockedAt: null,
        lastError: null,
      },
    });
  }

  async releaseForRetry(
    eventId: string,
    errorMessage: string,
  ): Promise<void> {
    await this.prisma.outboxEvent.updateMany({
      where: {
        eventId,
        status: 'PROCESSING',
      },
      data: {
        status: 'PENDING',
        lockedAt: null,
        lastError: errorMessage.slice(0, 4000),
      },
    });
  }
}

export const createOutboxRepository = (
  prisma: PrismaClient,
): OutboxRepository => new PrismaOutboxRepository(prisma);