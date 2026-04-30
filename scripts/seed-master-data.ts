/**
 * Development sample data. Run: `SEED_ENABLED=true npm run seed` (needs MongoDB).
 */
import { config } from 'dotenv';

config();

import mongoose from 'mongoose';

import { BrandModel } from '../src/models/Brand.model';
import { CategoryModel } from '../src/models/Category.model';
import { ProductModel } from '../src/models/Product.model';
import { SupplierModel } from '../src/models/Supplier.model';

async function run(): Promise<void> {
  if (process.env.SEED_ENABLED !== 'true') {
    // eslint-disable-next-line no-console
    console.log('Set SEED_ENABLED=true to run seed.');
    return;
  }
  if (process.env.NODE_ENV === 'production') {
    // eslint-disable-next-line no-console
    console.log('Seed disabled in production.');
    return;
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is required');
  }

  await mongoose.connect(uri);

  await BrandModel.deleteMany({ slug: 'seed-brand' });
  await CategoryModel.deleteMany({ slug: 'seed-root-cat' });
  await SupplierModel.deleteMany({ code: 'SEED-NCC' });
  await ProductModel.deleteMany({ sku: 'SEED-SKU-001' });

  const brand = await BrandModel.create({
    name: 'Seed Brand',
    slug: 'seed-brand',
    isActive: true,
  });

  const root = await CategoryModel.create({
    name: 'Seed Root',
    slug: 'seed-root-cat',
    sortOrder: 0,
    isActive: true,
  });

  const supplier = await SupplierModel.create({
    code: 'SEED-NCC',
    name: 'Seed Supplier',
    status: 'active',
  });

  await ProductModel.create({
    sku: 'SEED-SKU-001',
    barcode: 'SEEDBARCODE12',
    name: 'Seed Product',
    listPrice: 1000,
    categoryId: root._id,
    brandId: brand._id,
    supplierId: supplier._id,
    isActive: true,
    imageUrls: [],
  });

  // eslint-disable-next-line no-console
  console.log('Seed master data inserted.');
  await mongoose.connection.close();
}

void run().catch((e) => {
  // eslint-disable-next-line no-console
  console.error(e);
  process.exit(1);
});
