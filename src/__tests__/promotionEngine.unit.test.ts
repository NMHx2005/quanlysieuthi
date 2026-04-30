import { evaluatePromotions } from '../services/promotionEngine';

describe('promotionEngine.evaluate', () => {
  const lines = [
    {
      productId: 'p1',
      categoryId: 'c1',
      quantity: 2,
      unitPrice: 10000,
    },
  ];

  it('applies best product percent then category on remainder', () => {
    const rules = [
      {
        id: 'promo-p1',
        scope: 'product' as const,
        targetId: 'p1',
        percentOff: 10,
        priority: 1,
        stackable: false,
      },
      {
        id: 'promo-c1',
        scope: 'category' as const,
        targetId: 'c1',
        percentOff: 5,
        priority: 0,
        stackable: false,
      },
    ];
    const r = evaluatePromotions(lines, rules);
    expect(r.lines[0]!.listTotal).toBe(20000);
    expect(r.lines[0]!.lineDiscount).toBe(2000 + Math.floor(18000 * 0.05));
    expect(r.lines[0]!.appliedPromotionIds).toContain('promo-p1');
    expect(r.lines[0]!.appliedPromotionIds).toContain('promo-c1');
    expect(r.grandTotal).toBe(r.subtotal - r.discountTotal);
  });

  it('picks higher percent product rule', () => {
    const rules = [
      {
        id: 'low',
        scope: 'product' as const,
        targetId: 'p1',
        percentOff: 5,
        priority: 10,
        stackable: false,
      },
      {
        id: 'high',
        scope: 'product' as const,
        targetId: 'p1',
        percentOff: 15,
        priority: 0,
        stackable: false,
      },
    ];
    const r = evaluatePromotions(lines, rules);
    expect(r.lines[0]!.appliedPromotionIds).toEqual(['high']);
    expect(r.lines[0]!.lineDiscount).toBe(Math.floor(20000 * 0.15));
  });
});
