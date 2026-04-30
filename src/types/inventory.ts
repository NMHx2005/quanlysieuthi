import type { MovementType } from '../models/StockMovement.model';

export type PublicLocation = {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type PublicStock = {
  id: string;
  productId: string;
  locationId: string;
  quantity: number;
  reorderPoint: number | null;
  createdAt: string;
  updatedAt: string;
};

export type PublicStockMovement = {
  id: string;
  movementType: MovementType;
  deltaQty: number;
  quantityBefore: number;
  quantityAfter: number;
  productId: string;
  locationId: string;
  clientReferenceId: string | null;
  note: string | null;
  performedByUserId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PublicLowStockRow = PublicStock & {
  effectiveReorderPoint: number;
};

export type ApplyMovementInput =
  | {
      movementType: 'receipt';
      productId: string;
      locationId: string;
      quantity: number;
      clientReferenceId: string;
      note?: string;
      performedByUserId?: string | null;
    }
  | {
      movementType: 'issue';
      productId: string;
      locationId: string;
      quantity: number;
      clientReferenceId: string;
      note?: string;
      performedByUserId?: string | null;
    }
  | {
      movementType: 'adjustment';
      productId: string;
      locationId: string;
      deltaQty: number;
      clientReferenceId: string;
      note?: string;
      performedByUserId?: string | null;
    }
  | {
      movementType: 'stocktake';
      productId: string;
      locationId: string;
      targetQuantity: number;
      clientReferenceId: string;
      note?: string;
      performedByUserId?: string | null;
    };
