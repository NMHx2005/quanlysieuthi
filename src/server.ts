import mongoose from 'mongoose';

import { createApp } from './app';
import { env } from './config/env';
import { startPayosLoyaltyWorkerIfEnabled } from './jobs/payosLoyalty.job';
import { logger } from './utils/logger';

async function bootstrap(): Promise<void> {
  try {
    await mongoose.connect(env.MONGODB_URI);
    logger.info('MongoDB connected');
  } catch (err) {
    logger.error('MongoDB connection failed', { err });
    process.exit(1);
  }

  startPayosLoyaltyWorkerIfEnabled();

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info(`Server listening on port ${env.PORT}`, {
      env: env.NODE_ENV,
      apiPrefix: env.API_PREFIX,
    });
  });

  const shutdown = (signal: string): void => {
    logger.info(`${signal} received, closing server`);
    server.close(() => {
      void mongoose.connection.close().then(() => {
        logger.info('MongoDB connection closed');
        process.exit(0);
      });
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

void bootstrap();
