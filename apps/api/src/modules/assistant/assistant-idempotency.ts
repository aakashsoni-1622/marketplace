
import { createHash } from 'node:crypto';

export function createAssistantRequestHash(input: {
  conversationId?: number;
  message: string;
  timezone?: string;
  limit?: number;
}): string {
  // Normalize the request so equivalent payloads produce the same hash.
  const normalized = JSON.stringify({
    conversationId: input.conversationId ?? null,
    message: input.message.trim(),
    timezone: input.timezone ?? null,
    limit: input.limit ?? null,
  });

  return createHash('sha256')
    .update(normalized)
    .digest('hex');
}
