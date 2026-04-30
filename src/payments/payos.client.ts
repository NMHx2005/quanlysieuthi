import PayOS from '@payos/node';

import { env } from '../config/env';
import { AppError } from '../middlewares/errorHandler';

let client: PayOS | null = null;

export function isPayosCredentialsConfigured(): boolean {
  return (
    env.PAYOS_CLIENT_ID.length > 0 &&
    env.PAYOS_API_KEY.length > 0 &&
    env.PAYOS_CHECKSUM_KEY.length > 0
  );
}

export function isPayosRedirectUrlsConfigured(): boolean {
  return env.PAYOS_RETURN_URL.length > 0 && env.PAYOS_CANCEL_URL.length > 0;
}

export function getPayOSClient(): PayOS {
  if (!isPayosCredentialsConfigured()) {
    throw new AppError(503, 'PayOS is not configured', true, {
      code: 'PAYOS_NOT_CONFIGURED',
    });
  }
  if (!client) {
    client = new PayOS(
      env.PAYOS_CLIENT_ID,
      env.PAYOS_API_KEY,
      env.PAYOS_CHECKSUM_KEY,
      env.PAYOS_PARTNER_CODE
    );
  }
  return client;
}

export function createPaymentLink(
  input: Parameters<PayOS['createPaymentLink']>[0]
) {
  return getPayOSClient().createPaymentLink(input);
}

export function verifyPaymentWebhookData(
  body: Parameters<PayOS['verifyPaymentWebhookData']>[0]
) {
  return getPayOSClient().verifyPaymentWebhookData(body);
}

export function getPaymentLinkInformation(
  id: string | number
) {
  return getPayOSClient().getPaymentLinkInformation(id);
}
