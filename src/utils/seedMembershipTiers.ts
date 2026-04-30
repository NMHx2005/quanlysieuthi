import { MembershipTierModel } from '../models/MembershipTier.model';

const DEFAULT_TIERS = [
  {
    code: 'BRONZE',
    name: 'Bronze',
    sortOrder: 0,
    minLifetimeSpendVnd: 0,
    minLifetimePoints: 0,
    earnPointsPer1000Vnd: 1,
    maxEarnPointsPerOrder: null as number | null,
  },
  {
    code: 'SILVER',
    name: 'Silver',
    sortOrder: 1,
    minLifetimeSpendVnd: 5_000_000,
    minLifetimePoints: 5_000,
    earnPointsPer1000Vnd: 2,
    maxEarnPointsPerOrder: 500,
  },
  {
    code: 'GOLD',
    name: 'Gold',
    sortOrder: 2,
    minLifetimeSpendVnd: 20_000_000,
    minLifetimePoints: 20_000,
    earnPointsPer1000Vnd: 3,
    maxEarnPointsPerOrder: 1000,
  },
];

/** Upsert default tiers for dev/test (idempotent by code). */
export async function ensureDefaultMembershipTiers(): Promise<void> {
  for (const t of DEFAULT_TIERS) {
    await MembershipTierModel.findOneAndUpdate(
      { code: t.code },
      {
        $set: {
          name: t.name,
          sortOrder: t.sortOrder,
          minLifetimeSpendVnd: t.minLifetimeSpendVnd,
          minLifetimePoints: t.minLifetimePoints,
          earnPointsPer1000Vnd: t.earnPointsPer1000Vnd,
          maxEarnPointsPerOrder: t.maxEarnPointsPerOrder,
          isActive: true,
          deletedAt: null,
        },
      },
      { upsert: true, new: true }
    ).exec();
  }
}

export async function getDefaultBronzeTierId(): Promise<string> {
  await ensureDefaultMembershipTiers();
  const doc = await MembershipTierModel.findOne({ code: 'BRONZE' }).exec();
  if (!doc) {
    throw new Error('BRONZE tier missing after seed');
  }
  return String(doc._id);
}
