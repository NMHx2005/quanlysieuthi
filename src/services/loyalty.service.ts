import mongoose from 'mongoose';

import { AppError } from '../middlewares/errorHandler';
import type { CustomerDocument } from '../models/Customer.model';
import type { LoyaltyLedgerDocument } from '../models/LoyaltyLedger.model';
import * as customerRepo from '../repositories/customer.repository';
import * as ledgerRepo from '../repositories/loyaltyLedger.repository';
import * as tierRepo from '../repositories/membershipTier.repository';
import type {
  PublicCustomer,
  PublicLoyaltyLedgerEntry,
  PublicLoyaltySummary,
  PublicMembershipTier,
} from '../types/customer';
import { computeEarnPointsFromVnd } from '../utils/loyaltyPoints';
import { isMongoDuplicateKeyError } from '../utils/mongoErrors';

function toPublicTier(doc: {
  _id: unknown;
  code: string;
  name: string;
  sortOrder: number;
  minLifetimeSpendVnd: number;
  minLifetimePoints: number;
  earnPointsPer1000Vnd: number;
  maxEarnPointsPerOrder?: number | null;
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}): PublicMembershipTier {
  return {
    id: String(doc._id),
    code: doc.code,
    name: doc.name,
    sortOrder: doc.sortOrder,
    minLifetimeSpendVnd: doc.minLifetimeSpendVnd,
    minLifetimePoints: doc.minLifetimePoints,
    earnPointsPer1000Vnd: doc.earnPointsPer1000Vnd,
    maxEarnPointsPerOrder: doc.maxEarnPointsPerOrder ?? null,
    isActive: doc.isActive,
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
    updatedAt: (doc.updatedAt ?? new Date()).toISOString(),
  };
}

function toPublicCustomerSummary(doc: CustomerDocument): PublicCustomer {
  const c = doc as CustomerDocument & { createdAt?: Date; updatedAt?: Date };
  return {
    id: String(c._id),
    email: c.email ?? undefined,
    phone: c.phone ?? undefined,
    firstName: c.firstName ?? undefined,
    lastName: c.lastName ?? undefined,
    userId: c.userId ? String(c.userId) : undefined,
    tierId: String(c.tierId),
    pointsBalance: c.pointsBalance,
    lifetimeSpendVnd: c.lifetimeSpendVnd,
    createdAt: (c.createdAt ?? new Date()).toISOString(),
    updatedAt: (c.updatedAt ?? new Date()).toISOString(),
  };
}

function toPublicLedger(doc: LoyaltyLedgerDocument): PublicLoyaltyLedgerEntry {
  const e = doc as LoyaltyLedgerDocument & {
    createdAt?: Date;
    orderId?: unknown;
    paymentId?: string | null;
    note?: string | null;
    clientReferenceId?: string | null;
  };
  return {
    id: String(e._id),
    entryType: e.entryType,
    deltaPoints: e.deltaPoints,
    balanceBefore: e.balanceBefore,
    balanceAfter: e.balanceAfter,
    note: e.note ?? null,
    clientReferenceId: e.clientReferenceId ?? null,
    orderId: e.orderId ? String(e.orderId) : null,
    paymentId: e.paymentId ?? null,
    createdAt: (e.createdAt ?? new Date()).toISOString(),
  };
}

async function buildLedgerResponse(
  ledger: LoyaltyLedgerDocument
): Promise<{ ledger: PublicLoyaltyLedgerEntry; balance: number }> {
  const cust = await customerRepo.findCustomerById(String(ledger.customerId));
  if (!cust) {
    throw new AppError(500, 'Customer missing after ledger entry');
  }
  return {
    ledger: toPublicLedger(ledger),
    balance: cust.pointsBalance,
  };
}

export async function recalculateCustomerTier(
  customerId: string,
  session: mongoose.ClientSession | null
): Promise<void> {
  const customer = await customerRepo.findCustomerById(customerId, session);
  if (!customer) {
    return;
  }
  const tiers = await tierRepo.listActiveTiers(session);
  if (tiers.length === 0) {
    return;
  }
  const desc = [...tiers].sort((a, b) => b.sortOrder - a.sortOrder);
  const spend = customer.lifetimeSpendVnd;
  const pts = customer.pointsBalance;
  let chosen = desc[desc.length - 1]!;
  for (const t of desc) {
    if (
      spend >= t.minLifetimeSpendVnd ||
      pts >= t.minLifetimePoints
    ) {
      chosen = t;
      break;
    }
  }
  if (String(customer.tierId) !== String(chosen._id)) {
    await customerRepo.setCustomerTier(
      customerId,
      String(chosen._id),
      session
    );
  }
}

export type EarnPointsInput = {
  customerId: string;
  clientReferenceId: string;
  /** Award this many points directly (admin / tests). */
  explicitPoints?: number;
  /** Compute points from VND using customer's tier earn rate at txn start. */
  amountVnd?: number;
  orderId?: string;
  paymentId?: string;
  note?: string;
  performedByUserId?: string | null;
};

export async function earnPoints(
  input: EarnPointsInput
): Promise<{ ledger: PublicLoyaltyLedgerEntry; balance: number }> {
  const existing = await ledgerRepo.findLedgerByClientReferenceId(
    input.clientReferenceId
  );
  if (existing) {
    return buildLedgerResponse(existing);
  }

  if (
    input.explicitPoints === undefined &&
    (input.amountVnd === undefined || input.amountVnd <= 0)
  ) {
    throw new AppError(
      400,
      'Provide explicitPoints or positive amountVnd for earn'
    );
  }

  const session = await mongoose.startSession();
  try {
    let ledgerDoc: LoyaltyLedgerDocument | null = null;
    await session.withTransaction(async () => {
      const dup = await ledgerRepo.findLedgerByClientReferenceId(
        input.clientReferenceId,
        session
      );
      if (dup) {
        ledgerDoc = dup;
        return;
      }

      const customer = await customerRepo.findCustomerById(
        input.customerId,
        session
      );
      if (!customer) {
        throw new AppError(404, 'Customer not found');
      }
      const tier = await tierRepo.findTierById(
        String(customer.tierId),
        session
      );
      if (!tier) {
        throw new AppError(500, 'Membership tier missing');
      }

      let pointsToAdd = 0;
      if (input.explicitPoints !== undefined) {
        pointsToAdd = Math.floor(input.explicitPoints);
      } else {
        pointsToAdd = computeEarnPointsFromVnd(input.amountVnd!, tier);
      }
      if (pointsToAdd <= 0) {
        throw new AppError(400, 'Computed earn points must be positive');
      }

      const spendInc =
        input.amountVnd !== undefined && input.amountVnd > 0
          ? Math.floor(input.amountVnd)
          : 0;
      const balanceBefore = customer.pointsBalance;

      const updated = await customerRepo.incrementCustomerPointsAndSpend(
        input.customerId,
        pointsToAdd,
        spendInc,
        session
      );
      if (!updated) {
        throw new AppError(500, 'Failed to update customer balance');
      }
      const balanceAfter = updated.pointsBalance;

      await recalculateCustomerTier(input.customerId, session);

      ledgerDoc = await ledgerRepo.createLedgerEntry(
        {
          customerId: input.customerId,
          entryType: 'earn',
          deltaPoints: pointsToAdd,
          balanceBefore,
          balanceAfter,
          note: input.note?.trim() || undefined,
          clientReferenceId: input.clientReferenceId,
          orderId: input.orderId ?? undefined,
          paymentId: input.paymentId ?? undefined,
          performedByUserId: input.performedByUserId ?? undefined,
        },
        session
      );
    });

    if (!ledgerDoc) {
      const again = await ledgerRepo.findLedgerByClientReferenceId(
        input.clientReferenceId
      );
      if (again) {
        return buildLedgerResponse(again);
      }
      throw new AppError(500, 'Ledger entry was not created');
    }

    return buildLedgerResponse(ledgerDoc);
  } catch (err: unknown) {
    if (isMongoDuplicateKeyError(err)) {
      const dup = await ledgerRepo.findLedgerByClientReferenceId(
        input.clientReferenceId
      );
      if (dup) {
        return buildLedgerResponse(dup);
      }
    }
    throw err;
  } finally {
    session.endSession();
  }
}

export type RedeemPointsInput = {
  customerId: string;
  points: number;
  clientReferenceId: string;
  note?: string;
  performedByUserId?: string | null;
};

export async function redeemPoints(
  input: RedeemPointsInput
): Promise<{ ledger: PublicLoyaltyLedgerEntry; balance: number }> {
  const pts = Math.floor(input.points);
  if (pts <= 0) {
    throw new AppError(400, 'Redeem amount must be positive');
  }

  const existing = await ledgerRepo.findLedgerByClientReferenceId(
    input.clientReferenceId
  );
  if (existing) {
    return buildLedgerResponse(existing);
  }

  const session = await mongoose.startSession();
  try {
    let ledgerDoc: LoyaltyLedgerDocument | null = null;
    await session.withTransaction(async () => {
      const dup = await ledgerRepo.findLedgerByClientReferenceId(
        input.clientReferenceId,
        session
      );
      if (dup) {
        ledgerDoc = dup;
        return;
      }

      const customer = await customerRepo.findCustomerById(
        input.customerId,
        session
      );
      if (!customer) {
        throw new AppError(404, 'Customer not found');
      }
      const balanceBefore = customer.pointsBalance;

      const updated = await customerRepo.decrementPointsConditional(
        input.customerId,
        pts,
        session
      );
      if (!updated) {
        throw new AppError(
          400,
          'Insufficient points for redemption',
          true,
          { code: 'INSUFFICIENT_POINTS' }
        );
      }
      const balanceAfter = updated.pointsBalance;

      await recalculateCustomerTier(input.customerId, session);

      ledgerDoc = await ledgerRepo.createLedgerEntry(
        {
          customerId: input.customerId,
          entryType: 'redeem',
          deltaPoints: -pts,
          balanceBefore,
          balanceAfter,
          note: input.note?.trim() || undefined,
          clientReferenceId: input.clientReferenceId,
          performedByUserId: input.performedByUserId ?? undefined,
        },
        session
      );
    });

    if (!ledgerDoc) {
      const again = await ledgerRepo.findLedgerByClientReferenceId(
        input.clientReferenceId
      );
      if (again) {
        return buildLedgerResponse(again);
      }
      throw new AppError(500, 'Ledger entry was not created');
    }

    return buildLedgerResponse(ledgerDoc);
  } catch (err: unknown) {
    if (isMongoDuplicateKeyError(err)) {
      const dup = await ledgerRepo.findLedgerByClientReferenceId(
        input.clientReferenceId
      );
      if (dup) {
        return buildLedgerResponse(dup);
      }
    }
    throw err;
  } finally {
    session.endSession();
  }
}

export type AdjustPointsInput = {
  customerId: string;
  deltaPoints: number;
  clientReferenceId: string;
  note?: string;
  performedByUserId?: string | null;
};

export async function adjustPoints(
  input: AdjustPointsInput
): Promise<{ ledger: PublicLoyaltyLedgerEntry; balance: number }> {
  const delta = Math.trunc(input.deltaPoints);
  if (delta === 0) {
    throw new AppError(400, 'Adjustment delta cannot be zero');
  }

  const existing = await ledgerRepo.findLedgerByClientReferenceId(
    input.clientReferenceId
  );
  if (existing) {
    return buildLedgerResponse(existing);
  }

  const session = await mongoose.startSession();
  try {
    let ledgerDoc: LoyaltyLedgerDocument | null = null;
    await session.withTransaction(async () => {
      const dup = await ledgerRepo.findLedgerByClientReferenceId(
        input.clientReferenceId,
        session
      );
      if (dup) {
        ledgerDoc = dup;
        return;
      }

      const customer = await customerRepo.findCustomerById(
        input.customerId,
        session
      );
      if (!customer) {
        throw new AppError(404, 'Customer not found');
      }
      const balanceBefore = customer.pointsBalance;

      const updated = await customerRepo.adjustPointsConditional(
        input.customerId,
        delta,
        session
      );
      if (!updated) {
        throw new AppError(
          400,
          'Adjustment would result in negative balance',
          true,
          { code: 'INVALID_ADJUSTMENT' }
        );
      }
      const balanceAfter = updated.pointsBalance;

      await recalculateCustomerTier(input.customerId, session);

      ledgerDoc = await ledgerRepo.createLedgerEntry(
        {
          customerId: input.customerId,
          entryType: 'adjust',
          deltaPoints: delta,
          balanceBefore,
          balanceAfter,
          note: input.note?.trim() || undefined,
          clientReferenceId: input.clientReferenceId,
          performedByUserId: input.performedByUserId ?? undefined,
        },
        session
      );
    });

    if (!ledgerDoc) {
      const again = await ledgerRepo.findLedgerByClientReferenceId(
        input.clientReferenceId
      );
      if (again) {
        return buildLedgerResponse(again);
      }
      throw new AppError(500, 'Ledger entry was not created');
    }

    return buildLedgerResponse(ledgerDoc);
  } catch (err: unknown) {
    if (isMongoDuplicateKeyError(err)) {
      const dup = await ledgerRepo.findLedgerByClientReferenceId(
        input.clientReferenceId
      );
      if (dup) {
        return buildLedgerResponse(dup);
      }
    }
    throw err;
  } finally {
    session.endSession();
  }
}

export async function getLoyaltySummary(customerId: string): Promise<PublicLoyaltySummary> {
  const customer = await customerRepo.findCustomerById(customerId);
  if (!customer) {
    throw new AppError(404, 'Customer not found');
  }
  const tier = await tierRepo.findTierById(String(customer.tierId));
  if (!tier) {
    throw new AppError(500, 'Membership tier missing');
  }
  return {
    customer: toPublicCustomerSummary(customer),
    tier: toPublicTier(tier),
  };
}

export async function listLedgerForCustomer(params: {
  customerId: string;
  page: number;
  limit: number;
}): Promise<{
  items: PublicLoyaltyLedgerEntry[];
  total: number;
  page: number;
  limit: number;
}> {
  const skip = (params.page - 1) * params.limit;
  const { items, total } = await ledgerRepo.listLedgerByCustomer({
    customerId: params.customerId,
    skip,
    limit: params.limit,
  });
  return {
    items: items.map((d) => toPublicLedger(d)),
    total,
    page: params.page,
    limit: params.limit,
  };
}

/**
 * Phase 5–6: call from order/payment module after successful payment.
 */
export async function onOrderPaidStub(params: {
  customerId: string;
  orderId?: string;
  amountVnd: number;
  idempotencyKey: string;
  paymentId?: string;
}): Promise<{ ledger: PublicLoyaltyLedgerEntry; balance: number }> {
  return earnPoints({
    customerId: params.customerId,
    clientReferenceId: params.idempotencyKey,
    amountVnd: params.amountVnd,
    orderId: params.orderId,
    paymentId: params.paymentId,
    note: 'earn from order (stub)',
  });
}
