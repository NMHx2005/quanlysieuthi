import { env } from '../../config/env';
import { createGroqProvider } from './groqOpenAI';
import type { LlmProvider } from './types';

export type { ChatCompletionParams, ChatMessage, LlmProvider } from './types';
export { createGroqProvider } from './groqOpenAI';

export function isGroqAiConfigured(): boolean {
  return env.AI_PROVIDER === 'groq' && env.GROQ_API_KEY.trim().length > 0;
}

/** Resolves LLM provider from env; throws only if misconfigured (should guard with isGroqAiConfigured first). */
export function createLlmProviderFromEnv(): LlmProvider {
  if (env.AI_PROVIDER !== 'groq') {
    throw new Error(`Unsupported AI_PROVIDER: ${env.AI_PROVIDER}`);
  }
  const key = env.GROQ_API_KEY.trim();
  if (!key) {
    throw new Error('GROQ_API_KEY is empty');
  }
  return createGroqProvider(key, env.AI_MODEL.trim() || 'llama-3.1-8b-instant');
}
