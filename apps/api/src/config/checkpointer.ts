import { PostgresSaver } from '@langchain/langgraph-checkpoint-postgres';

import { env } from './env.js';

export const checkpointer = PostgresSaver.fromConnString(
  env.DATABASE_URL,
);

let setupPromise: Promise<void> | undefined;

export async function initializeCheckpointer(): Promise<void> {
  if (!setupPromise) {
    setupPromise = checkpointer.setup();
  }

  try {
    await setupPromise;
  } catch (error) {
    setupPromise = undefined;
    throw error;
  }
}