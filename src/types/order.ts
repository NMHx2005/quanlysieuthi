export type PublicOrder = {
  id: string;
  orderNumber: string;
  customerId: string | null;
  locationId: string;
  channel: 'pos' | 'online';
  status: 'draft' | 'confirmed' | 'paid' | 'cancelled';
  currency: string;
  subtotal: number;
  discountTotal: number;
  grandTotal: number;
  idempotencyKey: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PublicOrderLine = {
  id: string;
  productId: string;
  quantity: number;
  unitPriceSnapshot: number | null;
  lineDiscount: number;
  lineTotal: number | null;
  appliedPromotionIds: string[];
  productNameSnapshot: string | null;
};

export type PublicOrderDetail = PublicOrder & {
  lines: PublicOrderLine[];
};
