import { chatAdvisor } from '../services/aiAdvisor.service';
import * as productRepo from '../repositories/product.repository';
import type { LlmProvider } from '../ai/providers/types';

jest.mock('../repositories/product.repository');

jest.mock('../ai/providers', () => {
  const actual = jest.requireActual<typeof import('../ai/providers')>('../ai/providers');
  return {
    ...actual,
    /** Avoid picking up GROQ_API_KEY from developer .env during unit tests. */
    isGroqAiConfigured: jest.fn(() => false),
  };
});

const mockListProducts = productRepo.listProducts as jest.MockedFunction<
  typeof productRepo.listProducts
>;

describe('aiAdvisor.service', () => {
  const llm: LlmProvider = {
    chatCompletion: jest.fn().mockResolvedValue({ content: 'Bạn có thể thử sữa Demo Milk (SKU M1).' }),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockListProducts.mockResolvedValue({
      items: [
        {
          _id: '507f191e810c19729de860ea',
          name: 'Demo Milk',
          sku: 'M1',
          listPrice: 12000,
        } as unknown as Awaited<ReturnType<typeof productRepo.listProducts>>['items'][number],
      ],
      total: 1,
    });
  });

  it('returns LLM reply and productContextCount when llm is injected', async () => {
    const result = await chatAdvisor(
      { messages: [{ role: 'user', content: 'Gợi ý sữa' }], contextQuery: 'Milk' },
      { llm }
    );
    expect(result.reply).toContain('Demo Milk');
    expect(result.productContextCount).toBe(1);
    expect(result.disclaimer.length).toBeGreaterThan(10);
    expect(llm.chatCompletion).toHaveBeenCalled();
    const call = (llm.chatCompletion as jest.Mock).mock.calls[0][0];
    expect(call.system).toContain('Danh sách sản phẩm');
    expect(call.system).toContain('Demo Milk');
  });

  it('throws 503 when not configured and no injected llm', async () => {
    await expect(
      chatAdvisor({ messages: [{ role: 'user', content: 'Hi' }] }, {})
    ).rejects.toMatchObject({
      statusCode: 503,
      details: { code: 'AI_NOT_CONFIGURED' },
    });
  });

  it('maps LLM failures to 502', async () => {
    (llm.chatCompletion as jest.Mock).mockRejectedValueOnce(new Error('network'));
    await expect(
      chatAdvisor({ messages: [{ role: 'user', content: 'Hi' }] }, { llm })
    ).rejects.toMatchObject({
      statusCode: 502,
      details: { code: 'AI_PROVIDER_ERROR' },
    });
  });
});
