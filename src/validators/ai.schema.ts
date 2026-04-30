import { z } from 'zod';

const chatRoleSchema = z.enum(['user', 'assistant']);

const messageSchema = z.object({
  role: chatRoleSchema,
  content: z.string().min(1),
});

export const advisorChatBodySchema = z.object({
  messages: z.array(messageSchema).min(1),
  contextQuery: z.string().max(200).optional(),
});

export type AdvisorChatBody = z.infer<typeof advisorChatBodySchema>;
