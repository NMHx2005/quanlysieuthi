export type PublicCustomer = {
  id: string;
  email?: string;
  phone?: string;
  firstName?: string;
  lastName?: string;
  userId?: string;
  tierId: string;
  pointsBalance: number;
  lifetimeSpendVnd: number;
  createdAt: string;
  updatedAt: string;
};

export type PublicMembershipTier = {
  id: string;
  code: string;
  name: string;
  sortOrder: number;
  minLifetimeSpendVnd: number;
  minLifetimePoints: number;
  earnPointsPer1000Vnd: number;
  maxEarnPointsPerOrder: number | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type PublicLoyaltyLedgerEntry = {
  id: string;
  entryType: string;
  deltaPoints: number;
  balanceBefore: number;
  balanceAfter: number;
  note: string | null;
  clientReferenceId: string | null;
  orderId: string | null;
  paymentId: string | null;
  createdAt: string;
};

export type PublicLoyaltySummary = {
  customer: PublicCustomer;
  tier: PublicMembershipTier;
};
