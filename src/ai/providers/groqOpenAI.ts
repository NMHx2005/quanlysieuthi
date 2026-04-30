import OpenAI from 'openai';

import type { ChatCompletionParams, LlmProvider } from './types';

const GROQ_BASE_URL = 'https://api.groq.com/openai/v1';

export function createGroqProvider(apiKey: string, model: string): LlmProvider {
  const client = new OpenAI({
    apiKey,
    baseURL: GROQ_BASE_URL,
    maxRetries: 0,
  });

  return {
    async chatCompletion(params: ChatCompletionParams): Promise<{ content: string }> {
      const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
        { role: 'system', content: params.system },
        ...params.messages.map((m) => ({
          role: m.role as 'user' | 'assistant',
          content: m.content,
        })),
      ];

      const completion = await client.chat.completions.create(
        {
          model,
          messages,
          max_tokens: params.maxTokens,
        },
        { timeout: params.timeoutMs }
      );

      const content = completion.choices[0]?.message?.content?.trim() ?? '';
      return { content };
    },
  };
}
