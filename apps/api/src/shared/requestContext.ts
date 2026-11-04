import { AsyncLocalStorage } from 'node:async_hooks';
import type { Logger } from 'pino';
import { logger } from './logger.js';

interface Store {
  requestId: string;
}

export const requestContext = new AsyncLocalStorage<Store>();

export const getRequestId = (): string | undefined => requestContext.getStore()?.requestId;

/**
 * Logger that automatically carries the current request ID. Use it in services and
 * workers-from-requests so you do not have to pass `req` around just to log.
 * Outside a request it returns the plain root logger.
 */
export function getLogger(): Logger {
  const requestId = getRequestId();
  return requestId ? logger.child({ requestId }) : logger;
}
