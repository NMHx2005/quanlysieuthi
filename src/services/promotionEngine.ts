/**
 * Pure promotion evaluation — no DB I/O.
 * Order of application: product-scope rule (best percent among matching), then category-scope on remainder.
 * Discount amounts use Math.floor (VND integers).
 */

export type EngineCartLine = {
  productId: string;
  categoryId: string;
  quantity: number;
  unitPrice: number;
};

export type EnginePromotionRule = {
  id: string;
  scope: 'product' | 'category';
  targetId: string;
  percentOff: number;
  priority: number;
  stackable: boolean;
};

export type EngineLineResult = {
  productId: string;
  categoryId: string;
  quantity: number;
  unitPrice: number;
  listTotal: number;
  lineDiscount: number;
  lineTotal: number;
  appliedPromotionIds: string[];
};

export type EngineResult = {
  lines: EngineLineResult[];
  subtotal: number;
  discountTotal: number;
  grandTotal: number;
};

function pickBestProductRule(
  productId: string,
  rules: EnginePromotionRule[]
): EnginePromotionRule | null {
  const matching = rules.filter(
    (r) => r.scope === 'product' && r.targetId === productId
  );
  if (matching.length === 0) {
    return null;
  }
  return matching.reduce((a, b) =>
    b.percentOff > a.percentOff ||
    (b.percentOff === a.percentOff && b.priority > a.priority)
      ? b
      : a
  );
}

function pickBestCategoryRule(
  categoryId: string,
  rules: EnginePromotionRule[]
): EnginePromotionRule | null {
  const matching = rules.filter(
    (r) => r.scope === 'category' && r.targetId === categoryId
  );
  if (matching.length === 0) {
    return null;
  }
  return matching.reduce((a, b) =>
    b.percentOff > a.percentOff ||
    (b.percentOff === a.percentOff && b.priority > a.priority)
      ? b
      : a
  );
}

export function evaluatePromotions(
  lines: EngineCartLine[],
  rules: EnginePromotionRule[]
): EngineResult {
  const productRules = [...rules].filter((r) => r.scope === 'product');
  const categoryRules = [...rules].filter((r) => r.scope === 'category');

  const outLines: EngineLineResult[] = [];
  let subtotal = 0;
  let discountTotal = 0;

  for (const line of lines) {
    const listTotal = line.unitPrice * line.quantity;
    subtotal += listTotal;

    const appliedIds: string[] = [];
    let lineDiscount = 0;

    const pr = pickBestProductRule(line.productId, productRules);
    let afterProduct = listTotal;
    if (pr && pr.percentOff > 0) {
      const d = Math.floor((listTotal * pr.percentOff) / 100);
      lineDiscount += d;
      afterProduct = listTotal - d;
      appliedIds.push(pr.id);
    }

    const cr = pickBestCategoryRule(line.categoryId, categoryRules);
    if (cr && cr.percentOff > 0) {
      const d = Math.floor((afterProduct * cr.percentOff) / 100);
      lineDiscount += d;
      appliedIds.push(cr.id);
    }

    const lineTotal = listTotal - lineDiscount;
    discountTotal += lineDiscount;

    outLines.push({
      productId: line.productId,
      categoryId: line.categoryId,
      quantity: line.quantity,
      unitPrice: line.unitPrice,
      listTotal,
      lineDiscount,
      lineTotal,
      appliedPromotionIds: appliedIds,
    });
  }

  return {
    lines: outLines,
    subtotal,
    discountTotal,
    grandTotal: subtotal - discountTotal,
  };
}
