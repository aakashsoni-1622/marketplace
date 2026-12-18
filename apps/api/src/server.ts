
import { createApp } from './app.js';
import { env } from './config/env.js';
import { redis } from './config/redis.js';
import { prisma } from './config/database.js';
import { initializeCheckpointer } from './config/checkpointer.js';
import { lifecycle } from './shared/lifecycle.js';
import { logger } from './shared/logger.js';
import { recoverStaleAgentRuns } from './modules/assistant/agent-run.service.js';

async function startServer() {
  // 1. Verify Redis is available.
  const redisStatus = await redis.ping();
  logger.info(`Ping Redis: ${redisStatus}`);

  // 2. Establish the PostgreSQL connection.
  await prisma.$connect();
  logger.info('Connected to the database');

  // 3. Initialize LangGraph checkpoint tables.
  await initializeCheckpointer();
  logger.info('LangGraph checkpointer initialized');

  const recoveredRuns = await recoverStaleAgentRuns();
  logger.info(
  { recoveredRuns },
  'Stale AgentRuns recovered',
  );

  // 4. Start accepting requests only after initialization.
  const app = createApp();

  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT }, 'API listening');
  });

  return server;
}

const server = await startServer();

async function shutdown(
  signal: string,
  exitCode = 0,
): Promise<void> {
  if (lifecycle.shuttingDown) return;

  lifecycle.shuttingDown = true;
  logger.info({ signal }, 'Shutting down');

  const forceShutdown = setTimeout(() => {
    logger.error('Forced shutdown after timeout');
    process.exit(1);
  }, env.SHUTDOWN_TIMEOUT_MS);

  forceShutdown.unref();

  server.close(async (error) => {
    if (error) {
      logger.error({ error }, 'Error while closing server');
      process.exit(1);
    }

    try {
      if (redis.status === 'ready') {
        await redis.quit();
        logger.info('Redis connection closed');
      }

      await prisma.$disconnect();
      logger.info('Database connection closed');

      logger.info('Shutdown complete');
      process.exit(exitCode);
    } catch (error) {
      logger.error({ error }, 'Error during resource shutdown');
      process.exit(1);
    }
  });

  server.closeIdleConnections();
}

process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});

process.on('unhandledRejection', (reason) => {
  logger.fatal({ err: reason }, 'Unhandled promise rejection');
  void shutdown('unhandledRejection', 1);
});

process.on('uncaughtException', (error) => {
  logger.fatal({ err: error }, 'Uncaught exception');
  void shutdown('uncaughtException', 1);
});
