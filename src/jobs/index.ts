/**
 * BullMQ queues & workers.
 */
import { logger } from '../utils/logger';

export {
  enqueuePayosMarkPaidJob,
  getPayosMarkPaidQueue,
  startPayosLoyaltyWorkerIfEnabled,
} from './payosLoyalty.job';

/** Placeholder — replace with BullMQ worker that calls inventory listLowStock and notifies. */
export async function runLowStockScanPlaceholder(): Promise<void> {
  logger.info('low-stock scan placeholder (noop)');
}
