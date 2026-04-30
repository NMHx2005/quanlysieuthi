import type { Request, Response } from 'express';

import * as paymentService from '../services/payment.service';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';

export const handlePayosWebhook = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const raw = req.body;
    const text =
      Buffer.isBuffer(raw)
        ? raw.toString('utf8')
        : typeof raw === 'string'
          ? raw
          : null;
    if (text == null) {
      res.status(400).json({ success: false, message: 'Expected raw JSON body' });
      return;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      res.status(400).json({ success: false, message: 'Invalid JSON' });
      return;
    }
    const result = await paymentService.processPayosWebhookJsonBody(parsed);
    if (result.status === 200) {
      sendSuccess(
        res,
        200,
        { ok: true, duplicate: result.duplicate ?? false },
        'OK'
      );
      return;
    }
    if (result.status === 401) {
      res.status(401).send('Unauthorized');
      return;
    }
    if (result.status === 400) {
      res.status(400).json({ success: false, message: 'Bad Request' });
      return;
    }
    res.status(result.status).send('Service Unavailable');
  }
);
