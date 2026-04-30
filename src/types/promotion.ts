export type PublicPromotion = {
  id: string;
  code: string;
  name: string;
  scope: 'product' | 'category';
  targetId: string;
  percentOff: number;
  priority: number;
  stackable: boolean;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};
