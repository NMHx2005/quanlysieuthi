import type { ProductDocument } from '../models/Product.model';
import * as productRepo from '../repositories/product.repository';
import { env } from '../config/env';
import { AppError } from '../middlewares/errorHandler';
import { createLlmProviderFromEnv, isGroqAiConfigured } from '../ai/providers';
import type { LlmProvider } from '../ai/providers/types';
import { escapeRegex } from '../utils/regex';
import { logger } from '../utils/logger';
import type { AdvisorChatBody } from '../validators/ai.schema';

const ADVISOR_DISCLAIMER =
  'Thông tin mang tính tham khảo; giá và tồn kho có thể thay đổi. Vui lòng xác nhận trên hệ thống hoặc tại cửa hàng.';

export type AdvisorChatResult = {
  reply: string;
  disclaimer: string;
  productContextCount: number;
};

export function isAiAdvisorConfigured(): boolean {
  return isGroqAiConfigured();
}

function truncateMessageContent(content: string): string {
  const max = env.AI_MAX_MESSAGE_CHARS;
  if (content.length <= max) return content;
  return `${content.slice(0, max)}…`;
}

function normalizeMessages(body: AdvisorChatBody): { role: 'user' | 'assistant'; content: string }[] {
  const maxMsgs = env.AI_MAX_MESSAGES;
  const sliced = body.messages.length > maxMsgs ? body.messages.slice(-maxMsgs) : body.messages;
  return sliced.map((m) => ({
    role: m.role,
    content: truncateMessageContent(m.content.trim()),
  }));
}

function sanitizeContextQuery(raw: string | undefined): string | undefined {
  if (raw == null || raw.trim() === '') return undefined;
  const t = raw.trim().slice(0, env.AI_CONTEXT_QUERY_MAX_CHARS);
  return t || undefined;
}

function formatProductLine(p: ProductDocument): string {
  const name = (p.name ?? '').slice(0, 80);
  const sku = (p.sku ?? '').slice(0, 40);
  const price = p.listPrice ?? 0;
  const id = String(p._id);
  return `- id=${id}; sku=${sku}; name=${name}; priceVND=${price}`;
}

function buildSystemPrompt(catalogBlock: string): string {
  return [
    'Bạn là trợ lý tư vấn khách tại siêu thị.',
    'Chỉ được dùng thông tin trong danh sách sản phẩm bên dưới để gợi ý; không được bịa SKU, giá hoặc sản phẩm không có trong danh sách.',
    'Nếu danh sách rỗng hoặc không liên quan câu hỏi, hãy nói rõ bạn không có đủ dữ liệu catalog và gợi ý khách hỏi theo từ khóa khác hoặc liên hệ nhân viên.',
    'Trả lời ngắn gọn, lịch sự, tiếng Việt.',
    '',
    'Danh sách sản phẩm (catalog snapshot):',
    catalogBlock || '(không có sản phẩm phù hợp)',
  ].join('\n');
}

async function loadCatalogSnapshot(contextQuery: string | undefined): Promise<{
  lines: string[];
  count: number;
}> {
  const limit = env.AI_MAX_PRODUCTS;
  const searchRegex =
    contextQuery && contextQuery.length > 0
      ? new RegExp(escapeRegex(contextQuery), 'i')
      : undefined;

  const { items } = await productRepo.listProducts({
    skip: 0,
    limit,
    searchRegex,
    isActive: true,
  });

  const lines = items.map(formatProductLine);
  return { lines, count: items.length };
}

export type AdvisorChatDeps = {
  llm?: LlmProvider;
};

export async function chatAdvisor(
  body: AdvisorChatBody,
  deps: AdvisorChatDeps = {},
  logCtx?: { requestId?: string; userId?: string }
): Promise<AdvisorChatResult> {
  if (!deps.llm && !isAiAdvisorConfigured()) {
    throw new AppError(503, 'AI advisor is not configured', true, {
      code: 'AI_NOT_CONFIGURED',
    });
  }

  const messages = normalizeMessages(body);
  const contextQuery = sanitizeContextQuery(body.contextQuery);

  const { lines, count } = await loadCatalogSnapshot(contextQuery);
  const catalogBlock = lines.join('\n');
  const system = buildSystemPrompt(catalogBlock);

  logger.info('ai_advisor_request', {
    requestId: logCtx?.requestId,
    userId: logCtx?.userId,
    productContextCount: count,
    contextQueryLen: contextQuery?.length ?? 0,
    messageCount: messages.length,
    lastRole: messages[messages.length - 1]?.role,
  });

  const llm = deps.llm ?? createLlmProviderFromEnv();

  try {
    const { content } = await llm.chatCompletion({
      system,
      messages,
      maxTokens: env.AI_COMPLETION_MAX_TOKENS,
      timeoutMs: env.AI_REQUEST_TIMEOUT_MS,
    });

    if (!content) {
      throw new AppError(502, 'AI returned an empty reply', true, {
        code: 'AI_EMPTY_REPLY',
      });
    }

    return {
      reply: content,
      disclaimer: ADVISOR_DISCLAIMER,
      productContextCount: count,
    };
  } catch (err: unknown) {
    if (err instanceof AppError) throw err;

    const status = (err as { status?: number })?.status;
    const code = (err as { code?: string })?.code;
    if (status === 429 || code === 'rate_limit_exceeded') {
      throw new AppError(429, 'AI rate limit reached; try again later', true, {
        code: 'AI_RATE_LIMIT',
      });
    }

    logger.error('ai_advisor_llm_failed', {
      requestId: logCtx?.requestId,
      message: err instanceof Error ? err.message : String(err),
    });
    throw new AppError(502, 'AI provider request failed', true, {
      code: 'AI_PROVIDER_ERROR',
    });
  }
}
