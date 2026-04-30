import type { MembershipTierDocument } from '../models/MembershipTier.model';

/**
 * Integer points only. Rounding: **floor** (VND / 1000) then multiply by rate.
 * All VND → points conversion should go through this function for a single convention.
 */
export function computeEarnPointsFromVnd(
  amountVnd: number,
  tier: Pick<
    MembershipTierDocument,
    'earnPointsPer1000Vnd' | 'maxEarnPointsPerOrder'
  >
): number {
  const vnd = Math.max(0, Math.floor(amountVnd));
  const units = Math.floor(vnd / 1000);
  let pts = units * tier.earnPointsPer1000Vnd;
  if (
    tier.maxEarnPointsPerOrder != null &&
    tier.maxEarnPointsPerOrder >= 0
  ) {
    pts = Math.min(pts, tier.maxEarnPointsPerOrder);
  }
  return pts;
}
