/**
 * Full demo dataset for local learning / QA. Idempotent by demo-* prefixes.
 *
 * Run: SEED_DEMO=true npm run seed:demo
 * Password for all demo users: DEMO_SEED_PASSWORD (default DemoPass123!)
 */
import { config } from 'dotenv';

config();

import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

import { UserModel } from '../src/models/User.model';
import { CustomerModel } from '../src/models/Customer.model';
import { BrandModel } from '../src/models/Brand.model';
import { CategoryModel } from '../src/models/Category.model';
import { SupplierModel } from '../src/models/Supplier.model';
import { ProductModel } from '../src/models/Product.model';
import { LocationModel } from '../src/models/Location.model';
import { PromotionModel } from '../src/models/Promotion.model';
import { OrderModel } from '../src/models/Order.model';
import { OrderLineModel } from '../src/models/OrderLine.model';
import { StockModel } from '../src/models/Stock.model';
import { StockMovementModel } from '../src/models/StockMovement.model';
import { IdempotencyRecordModel } from '../src/models/IdempotencyRecord.model';
import { LoyaltyLedgerModel } from '../src/models/LoyaltyLedger.model';
import { PayOSPaymentIntentModel } from '../src/models/PayOSPaymentIntent.model';
import { PaymentTransactionModel } from '../src/models/PaymentTransaction.model';
import { ensureDefaultMembershipTiers, getDefaultBronzeTierId } from '../src/utils/seedMembershipTiers';
import * as inventoryService from '../src/services/inventory.service';
import * as orderService from '../src/services/order.service';

const DEMO_EMAIL_RE = /@demo\.local$/;
const DEMO_PHONE_RE = /^0900DEMO/;
const DEMO_SKU_RE = /^DEMO-/u;
const DEMO_LOC_RE = /^DEMO-/u;
const DEMO_ORDER_IDEMPOTENCY_RE = /^demo-seed-/;

function demoPassword(): string {
  return process.env.DEMO_SEED_PASSWORD?.trim() || 'DemoPass123!';
}

function hashDemoPassword(value: string): string {
  const roundsRaw = Number(process.env.BCRYPT_ROUNDS ?? '12');
  const rounds = Number.isFinite(roundsRaw)
    ? Math.min(Math.max(Math.floor(roundsRaw), 4), 14)
    : 12;
  return bcrypt.hashSync(value, rounds);
}

async function purgeDemoData(): Promise<void> {
  const demoOrders = await OrderModel.find({
    idempotencyKey: DEMO_ORDER_IDEMPOTENCY_RE,
  })
    .select('_id')
    .lean()
    .exec();
  const orderIds = demoOrders.map((o) => o._id);

  if (orderIds.length > 0) {
    await PayOSPaymentIntentModel.deleteMany({ orderId: { $in: orderIds } }).exec();
    await PaymentTransactionModel.deleteMany({ orderId: { $in: orderIds } }).exec();
    await LoyaltyLedgerModel.deleteMany({ orderId: { $in: orderIds } }).exec();
    await OrderLineModel.deleteMany({ orderId: { $in: orderIds } }).exec();
    await OrderModel.deleteMany({ _id: { $in: orderIds } }).exec();
  }

  await IdempotencyRecordModel.deleteMany({ key: DEMO_ORDER_IDEMPOTENCY_RE }).exec();

  const demoProducts = await ProductModel.find({ sku: DEMO_SKU_RE }).select('_id').lean().exec();
  const demoProductIds = demoProducts.map((p) => p._id);
  const demoLocations = await LocationModel.find({ code: DEMO_LOC_RE }).select('_id').lean().exec();
  const demoLocationIds = demoLocations.map((l) => l._id);

  if (demoProductIds.length > 0 && demoLocationIds.length > 0) {
    await StockMovementModel.deleteMany({
      productId: { $in: demoProductIds },
      locationId: { $in: demoLocationIds },
    }).exec();
    await StockModel.deleteMany({
      productId: { $in: demoProductIds },
      locationId: { $in: demoLocationIds },
    }).exec();
  }

  await PromotionModel.deleteMany({ code: /^DEMO-/u }).exec();
  await ProductModel.deleteMany({ sku: DEMO_SKU_RE }).exec();

  await CategoryModel.deleteMany({
    slug: /^demo-cat-/u,
    parentId: { $ne: null },
  }).exec();
  await CategoryModel.deleteMany({ slug: /^demo-cat-/u }).exec();

  await BrandModel.deleteMany({ slug: /^demo-brand-/u }).exec();
  await SupplierModel.deleteMany({ code: /^DEMO-/u }).exec();
  await LocationModel.deleteMany({ code: DEMO_LOC_RE }).exec();

  const demoCustomers = await CustomerModel.find({ phone: DEMO_PHONE_RE }).select('_id').lean().exec();
  const custIds = demoCustomers.map((c) => c._id);
  if (custIds.length > 0) {
    await LoyaltyLedgerModel.deleteMany({ customerId: { $in: custIds } }).exec();
    await CustomerModel.deleteMany({ _id: { $in: custIds } }).exec();
  }

  await UserModel.deleteMany({ email: DEMO_EMAIL_RE }).exec();
}

async function ensureProductIndexesForCurrentSchema(): Promise<void> {
  const indexes = await ProductModel.collection.indexes();
  const legacyIndexes = indexes.filter((idx) => {
    if (idx.name === '_id_') {
      return false;
    }
    const keys = Object.keys(idx.key ?? {});
    return keys.some(
      (k) =>
        k === 'slug' ||
        k.startsWith('variants.') ||
        k.startsWith('options.') ||
        k.startsWith('attributes.')
    );
  });

  for (const idx of legacyIndexes) {
    const indexName = idx.name;
    if (!indexName) {
      continue;
    }
    await ProductModel.collection.dropIndex(indexName);
    // eslint-disable-next-line no-console
    console.log(`Dropped legacy products index: ${indexName}`);
  }
}

async function ensureCustomerIndexesForCurrentSchema(): Promise<void> {
  const indexes = await CustomerModel.collection.indexes();
  const userIdIndex = indexes.find((idx) => idx.name === 'userId_1');
  if (!userIdIndex) {
    return;
  }
  const isUnique = Boolean(userIdIndex.unique);
  const isSparse = Boolean(userIdIndex.sparse);
  if (isUnique && !isSparse) {
    await CustomerModel.collection.dropIndex('userId_1');
    await CustomerModel.collection.createIndex(
      { userId: 1 },
      { unique: true, sparse: true }
    );
    // eslint-disable-next-line no-console
    console.log('Rebuilt legacy customers index: userId_1 as unique+sparse');
  }
}

async function seedUsers(): Promise<Record<string, string>> {
  const pwd = hashDemoPassword(demoPassword());
  const matrix: Array<{ email: string; role: 'Admin' | 'Manager' | 'Staff' | 'Cashier' }> = [
    { email: 'demo.admin@demo.local', role: 'Admin' },
    { email: 'demo.manager@demo.local', role: 'Manager' },
    { email: 'demo.staff@demo.local', role: 'Staff' },
    { email: 'demo.cashier@demo.local', role: 'Cashier' },
  ];

  const ids: Record<string, string> = {};
  for (const u of matrix) {
    const doc = await UserModel.create({
      email: u.email,
      passwordHash: pwd,
      userType: 'internal',
      role: u.role,
      firstName: 'Demo',
      lastName: u.role,
      isActive: true,
    });
    ids[u.role] = String(doc._id);
  }
  return ids;
}

async function seedCatalog(): Promise<{
  catBev: string;
  supp1: string;
  productIds: string[];
}> {
  const brandA = await BrandModel.create({
    name: 'Demo Brand Alpha',
    slug: 'demo-brand-alpha',
    isActive: true,
  });
  const brandB = await BrandModel.create({
    name: 'Demo Brand Beta',
    slug: 'demo-brand-beta',
    isActive: true,
  });

  const catRoot = await CategoryModel.create({
    name: 'Demo Groceries',
    slug: 'demo-cat-root',
    sortOrder: 0,
    isActive: true,
  });

  const catBev = await CategoryModel.create({
    name: 'Demo Beverages',
    slug: 'demo-cat-beverages',
    parentId: catRoot._id,
    sortOrder: 1,
    isActive: true,
  });

  const catSnack = await CategoryModel.create({
    name: 'Demo Snacks',
    slug: 'demo-cat-snacks',
    parentId: catRoot._id,
    sortOrder: 2,
    isActive: true,
  });

  const supp1 = await SupplierModel.create({
    code: 'DEMO-NCC-01',
    name: 'Demo Supplier One',
    status: 'active',
  });

  const prices = [5000, 8000, 12000, 15000, 22000, 35000, 48000, 99000, 125000, 4500, 6700, 8900];
  const names = [
    'Demo Water 500ml',
    'Demo Cola Can',
    'Demo Juice Box',
    'Demo Energy Drink',
    'Demo Green Tea',
    'Demo Chips Salt',
    'Demo Crackers',
    'Demo Chocolate Bar',
    'Demo Instant Noodles',
    'Demo Milk 1L',
    'Demo Yogurt',
    'Demo Candy Mix',
  ];

  const cats = [catBev, catBev, catBev, catBev, catBev, catSnack, catSnack, catSnack, catSnack, catBev, catSnack, catSnack];
  const brands = [brandA, brandA, brandB, brandB, brandA, brandB, brandA, brandB, brandA, brandA, brandB, brandA];

  const productIds: string[] = [];
  for (let i = 0; i < 12; i++) {
    const n = i + 1;
    const sku = `DEMO-SKU-${String(n).padStart(2, '0')}`;
    const p = await ProductModel.create({
      sku,
      barcode: `DEMOBAR${String(n).padStart(4, '0')}`,
      name: names[i]!,
      listPrice: prices[i]!,
      categoryId: cats[i]!._id,
      brandId: brands[i]!._id,
      supplierId: supp1._id,
      isActive: true,
      imageUrls: [],
      defaultReorderPoint: 10,
    });
    productIds.push(String(p._id));
  }

  return {
    catBev: String(catBev._id),
    supp1: String(supp1._id),
    productIds,
  };
}

async function seedLocations(): Promise<{ locA: string; locB: string }> {
  const locA = await LocationModel.create({
    code: 'DEMO-LOC-STORE-A',
    name: 'Demo Store A',
    isActive: true,
  });
  const locB = await LocationModel.create({
    code: 'DEMO-LOC-STORE-B',
    name: 'Demo Store B',
    isActive: true,
  });
  return { locA: String(locA._id), locB: String(locB._id) };
}

async function seedStock(productIds: string[], locA: string, adminUserId: string): Promise<void> {
  for (const pid of productIds.slice(0, 8)) {
    await inventoryService.applyMovement({
      movementType: 'receipt',
      productId: pid,
      locationId: locA,
      quantity: 200,
      clientReferenceId: `demo-seed-receipt-${pid}-${locA}`,
      note: 'Demo seed stock',
      performedByUserId: adminUserId,
    });
  }
}

async function seedPromotions(productIdBev: string, catBevId: string): Promise<void> {
  const startsAt = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
  const endsAt = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000);

  await PromotionModel.create({
    code: 'DEMO-PROMO-P01',
    name: 'Demo 10% off first beverage SKU',
    scope: 'product',
    targetId: productIdBev,
    percentOff: 10,
    priority: 10,
    stackable: false,
    startsAt,
    endsAt,
    isActive: true,
  });

  await PromotionModel.create({
    code: 'DEMO-PROMO-C01',
    name: 'Demo 5% category beverages',
    scope: 'category',
    targetId: catBevId,
    percentOff: 5,
    priority: 5,
    stackable: false,
    startsAt,
    endsAt,
    isActive: true,
  });
}

async function seedCustomers(
  tierId: string
): Promise<{ cust1: string; cust2: string }> {
  const customerPwd = hashDemoPassword(demoPassword());
  const u1 = await UserModel.create({
    email: 'demo.customer1@demo.local',
    passwordHash: customerPwd,
    userType: 'customer',
    role: 'Customer',
    firstName: 'Demo',
    lastName: 'Customer1',
    isActive: true,
  });
  const u2 = await UserModel.create({
    email: 'demo.customer2@demo.local',
    passwordHash: customerPwd,
    userType: 'customer',
    role: 'Customer',
    firstName: 'Demo',
    lastName: 'Customer2',
    isActive: true,
  });

  const c1 = await CustomerModel.create({
    phone: '0900DEMO001',
    email: 'demo.customer1@demo.local',
    firstName: 'Demo',
    lastName: 'Retail',
    userId: u1._id,
    tierId,
    pointsBalance: 0,
    lifetimeSpendVnd: 0,
  });
  const c2 = await CustomerModel.create({
    phone: '0900DEMO002',
    email: 'demo.customer2@demo.local',
    firstName: 'Demo',
    lastName: 'Wholesale',
    userId: u2._id,
    tierId,
    pointsBalance: 0,
    lifetimeSpendVnd: 0,
  });
  return { cust1: String(c1._id), cust2: String(c2._id) };
}

async function seedOrders(params: {
  locA: string;
  cust1: string;
  productIds: string[];
  adminUserId: string;
}): Promise<void> {
  const { locA, cust1, productIds, adminUserId } = params;
  const p0 = productIds[0]!;
  const p1 = productIds[1]!;

  await orderService.createDraftOrder({
    locationId: locA,
    channel: 'pos',
    customerId: cust1,
    lines: [
      { productId: p0, quantity: 2 },
      { productId: p1, quantity: 1 },
    ],
    idempotencyKey: 'demo-seed-order-pos-1',
  });

  const posOrder = await OrderModel.findOne({ idempotencyKey: 'demo-seed-order-pos-1' }).exec();
  if (!posOrder) {
    throw new Error('Demo POS order missing after create');
  }
  const posOrderId = String(posOrder._id);

  await orderService.checkoutOrder({
    orderId: posOrderId,
    checkoutIdempotencyKey: 'demo-seed-checkout-pos-1',
    performedByUserId: adminUserId,
  });

  await orderService.markOrderPaid({
    orderId: posOrderId,
    performedByUserId: adminUserId,
  });

  await orderService.createDraftOrder({
    locationId: locA,
    channel: 'online',
    customerId: cust1,
    lines: [{ productId: p0, quantity: 3 }],
    idempotencyKey: 'demo-seed-order-online-1',
  });

  const onlineOrder = await OrderModel.findOne({
    idempotencyKey: 'demo-seed-order-online-1',
  }).exec();
  if (!onlineOrder) {
    throw new Error('Demo online order missing after create');
  }

  await orderService.checkoutOrder({
    orderId: String(onlineOrder._id),
    checkoutIdempotencyKey: 'demo-seed-checkout-online-1',
    performedByUserId: adminUserId,
  });
}

async function run(): Promise<void> {
  if (process.env.SEED_DEMO !== 'true') {
    // eslint-disable-next-line no-console
    console.log('Set SEED_DEMO=true to run full demo seed.');
    return;
  }
  if (process.env.NODE_ENV === 'production') {
    // eslint-disable-next-line no-console
    console.log('Demo seed disabled in production.');
    return;
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is required');
  }

  await mongoose.connect(uri);

  await ensureProductIndexesForCurrentSchema();
  await ensureCustomerIndexesForCurrentSchema();
  await purgeDemoData();
  await ensureDefaultMembershipTiers();
  const tierId = await getDefaultBronzeTierId();

  const userIds = await seedUsers();
  const adminUserId = userIds.Admin;
  if (!adminUserId) {
    throw new Error('Demo Admin user missing');
  }

  const catalog = await seedCatalog();
  const { locA } = await seedLocations();

  await seedPromotions(catalog.productIds[0]!, catalog.catBev);
  await seedStock(catalog.productIds, locA, adminUserId);

  const customers = await seedCustomers(tierId);
  await seedOrders({
    locA,
    cust1: customers.cust1,
    productIds: catalog.productIds,
    adminUserId,
  });

  // eslint-disable-next-line no-console
  console.log('Demo seed complete.');
  // eslint-disable-next-line no-console
  console.log('Users (@demo.local): demo.admin, demo.manager, demo.staff, demo.cashier');
  // eslint-disable-next-line no-console
  console.log(`Password: ${demoPassword()}`);
  // eslint-disable-next-line no-console
  console.log(`Tier BRONZE id: ${tierId}`);
  // eslint-disable-next-line no-console
  console.log(`Location A (DEMO-LOC-STORE-A): ${locA}`);
  // eslint-disable-next-line no-console
  console.log(`Customer phones: 0900DEMO001, 0900DEMO002`);

  await mongoose.connection.close();
}

void run().catch((e) => {
  // eslint-disable-next-line no-console
  console.error(e);
  process.exit(1);
});
