export type ChatRole = 'system' | 'user' | 'assistant';

export interface ChatMessage {
  role: Exclude<ChatRole, 'system'>;
  content: string;
}

export interface ChatCompletionParams {
  system: string;
  messages: ChatMessage[];
  maxTokens: number;
  timeoutMs: number;
}

export interface LlmProvider {
  chatCompletion(params: ChatCompletionParams): Promise<{ content: string }>;
}
