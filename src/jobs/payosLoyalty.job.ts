import { Queue, Worker } from 'bullmq';
import IORedis from 'ioredis';

import { env } from '../config/env';
import { AppError } from '../middlewares/errorHandler';
import * as intentRepo from '../repositories/payOSPaymentIntent.repository';
import * as txnRepo from '../repositories/paymentTransaction.repository';
import * as orderService from '../services/order.service';
import { isMongoDuplicateKeyError } from '../utils/mongoErrors';
import { logger } from '../utils/logger';

const QUEUE_NAME = 'payos-mark-paid';

let connection: IORedis | null = null;
let queue: Queue | null = null;
let worker: Worker | null = null;

function getRedisConnection(): IORedis {
  if (!connection) {
    connection = new IORedis({
      host: env.REDIS_HOST,
      port: env.REDIS_PORT,
      password: env.REDIS_PASSWORD || undefined,
      maxRetriesPerRequest: null,
    });
  }
  return connection;
}

export type PayosMarkPaidJobPayload = {
  orderId: string;
  reference: string;
  payosOrderCode: number;
  amount: number;
  currency: string;
  payosCode: string;
  payosDesc: string;
  paymentLinkId: string;
  rawPayloadMin: Record<string, unknown>;
};

export function getPayosMarkPaidQueue(): Queue {
  if (!queue) {
    queue = new Queue(QUEUE_NAME, {
      connection: getRedisConnection(),
    });
  }
  return queue;
}

export async function enqueuePayosMarkPaidJob(
  payload: PayosMarkPaidJobPayload
): Promise<void> {
  const q = getPayosMarkPaidQueue();
  try {
    await q.add('mark-paid', payload, {
      jobId: `payos:${payload.reference}`,
      removeOnComplete: true,
      attempts: 5,
      backoff: { type: 'exponential', delay: 2000 },
    });
  } catch (err) {
    logger.warn('PayOS enqueue duplicate or failed', { err });
  }
}

export function startPayosLoyaltyWorkerIfEnabled(): void {
  if (!env.PAYOS_LOYALTY_ASYNC) {
    return;
  }
  if (worker) {
    return;
  }
  worker = new Worker<PayosMarkPaidJobPayload>(
    QUEUE_NAME,
    async (job) => {
      const p = job.data;
      try {
        await orderService.markOrderPaid({
          orderId: p.orderId,
          performedByUserId: null,
        });
      } catch (e: unknown) {
        if (e instanceof AppError && e.statusCode === 409) {
          logger.warn('PayOS worker mark paid skipped', {
            orderId: p.orderId,
            message: e.message,
          });
        } else {
          throw e;
        }
      }
      try {
        await txnRepo.createTransaction({
          payosReference: p.reference,
          orderId: p.orderId,
          payosOrderCode: p.payosOrderCode,
          amount: p.amount,
          currency: p.currency,
          mappedStatus: 'paid',
          payosCode: p.payosCode,
          payosDesc: p.payosDesc,
          paymentLinkId: p.paymentLinkId,
          rawPayloadMin: p.rawPayloadMin,
        });
      } catch (e: unknown) {
        if (!isMongoDuplicateKeyError(e)) {
          throw e;
        }
      }
      await intentRepo.updateIntentByOrderCode(p.payosOrderCode, {
        status: 'paid',
      });
    },
    { connection: getRedisConnection() }
  );
  worker.on('failed', (j, err) => {
    logger.error('PayOS worker job failed', { err, jobId: j?.id });
  });
}
