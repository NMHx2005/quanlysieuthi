import type { Request, Response } from 'express';

import * as aiAdvisorService from '../services/aiAdvisor.service';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';

export const postAdvisorChat = asyncHandler(async (req: Request, res: Response) => {
  const result = await aiAdvisorService.chatAdvisor(req.body, {}, {
    requestId: req.requestId,
    userId: req.user?.id,
  });
  sendSuccess(
    res,
    200,
    {
      reply: result.reply,
      disclaimer: result.disclaimer,
      productContextCount: result.productContextCount,
    },
    'OK'
  );
});
