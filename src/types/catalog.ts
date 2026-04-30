export type PublicBrand = {
  id: string;
  name: string;
  slug?: string;
  description?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type PublicCategory = {
  id: string;
  name: string;
  slug?: string;
  parentId?: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type PublicSupplier = {
  id: string;
  code: string;
  name: string;
  contactName?: string;
  phone?: string;
  email?: string;
  address?: string;
  status: 'active' | 'inactive';
  notes?: string;
  createdAt: string;
  updatedAt: string;
};

export type PublicProduct = {
  id: string;
  sku: string;
  barcode?: string;
  name: string;
  description?: string;
  listPrice: number;
  categoryId: string;
  brandId?: string;
  supplierId?: string;
  isActive: boolean;
  imageUrls: string[];
  /** Default low-stock threshold (optional); used when Stock.reorderPoint is unset. */
  defaultReorderPoint?: number | null;
  createdAt: string;
  updatedAt: string;
};
