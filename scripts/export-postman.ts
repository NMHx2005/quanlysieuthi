/**
 * Convert docs/api-test-catalog.json to Postman Collection v2.1.
 * Run: npm run export:postman
 */
import { mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

type CatalogEndpoint = {
  name: string;
  method: string;
  path: string;
  auth?: 'none' | 'bearer';
  query?: Record<string, unknown>;
  exampleRequest?: unknown;
  /** Shown as Postman request description (Markdown-friendly). */
  note?: string;
};

type Catalog = {
  meta: { baseUrl: string; apiPrefix: string };
  variables: Record<string, string>;
  endpoints: CatalogEndpoint[];
};

function toPostmanPath(path: string): string {
  return path
    .replaceAll(':userId', '{{userId}}')
    .replaceAll(':brandId', '{{brandId}}')
    .replaceAll(':categoryId', '{{categoryId}}')
    .replaceAll(':supplierId', '{{supplierId}}')
    .replaceAll(':productId', '{{productId}}')
    .replaceAll(':locationId', '{{locationId}}')
    .replaceAll(':customerId', '{{customerId}}')
    .replaceAll(':promotionId', '{{promotionId}}')
    .replaceAll(':tierId', '{{tierId}}')
    .replaceAll(':orderId', '{{orderId}}');
}

function moduleFromPath(path: string): string {
  if (path === '/health' || path === '/__error-envelope') {
    return 'System';
  }
  if (path.startsWith('/webhooks/')) {
    return 'Webhooks';
  }
  if (path.startsWith('/auth')) {
    return 'Auth';
  }
  if (path.startsWith('/users')) {
    return 'Users';
  }
  if (path.startsWith('/brands') || path.startsWith('/categories') || path.startsWith('/suppliers') || path.startsWith('/products')) {
    return 'Catalog';
  }
  if (path.startsWith('/locations') || path.startsWith('/inventory')) {
    return 'Inventory';
  }
  if (path.startsWith('/customers') || path.startsWith('/membership-tiers')) {
    return 'Customers & Loyalty';
  }
  if (path.startsWith('/promotions')) {
    return 'Promotions';
  }
  if (path.startsWith('/orders')) {
    return 'Orders';
  }
  if (path.startsWith('/payments')) {
    return 'Payments';
  }
  if (path.startsWith('/ai')) {
    return 'AI';
  }
  return 'Misc';
}

function run(): void {
  const root = process.cwd();
  const catalogPath = join(root, 'docs', 'api-test-catalog.json');
  const outPath = join(root, 'docs', 'postman_collection.json');
  const raw = readFileSync(catalogPath, 'utf8');
  const catalog = JSON.parse(raw) as Catalog;

  const requestItems = catalog.endpoints.map((ep) => {
    const normalizedPath = toPostmanPath(ep.path);
    const url = `{{baseUrl}}{{apiPrefix}}${normalizedPath}`;
    return {
      module: moduleFromPath(ep.path),
      item: {
        name: ep.name,
        request: {
          ...(ep.note ? { description: ep.note } : {}),
          method: ep.method.toUpperCase(),
          header: [
            { key: 'Content-Type', value: 'application/json' },
            ...(ep.auth === 'bearer'
              ? [{ key: 'Authorization', value: 'Bearer {{accessToken}}' }]
              : []),
          ],
          url: {
            raw: url,
            host: ['{{baseUrl}}'],
            path: normalizedPath.replace(/^\//u, '').split('/'),
            query: ep.query
              ? Object.entries(ep.query).map(([k, v]) => ({
                  key: k,
                  value: String(v ?? ''),
                }))
              : [],
          },
          body: ep.exampleRequest
            ? {
                mode: 'raw',
                raw: JSON.stringify(ep.exampleRequest, null, 2),
                options: { raw: { language: 'json' } },
              }
            : undefined,
        },
      },
    };
  });

  const grouped = new Map<string, Array<(typeof requestItems)[number]['item']>>();
  for (const it of requestItems) {
    const arr = grouped.get(it.module) ?? [];
    arr.push(it.item);
    grouped.set(it.module, arr);
  }

  const moduleOrder = [
    'System',
    'Webhooks',
    'Auth',
    'Users',
    'Catalog',
    'Inventory',
    'Customers & Loyalty',
    'Promotions',
    'Orders',
    'Payments',
    'AI',
    'Misc',
  ];

  const collection = {
    info: {
      _postman_id: 'c2e4f2c8-54f8-4eac-9a5a-seed-api-catalog',
      name: 'Supermarket Management API (Generated)',
      schema:
        'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
    },
    variable: [
      { key: 'baseUrl', value: catalog.meta.baseUrl },
      { key: 'apiPrefix', value: catalog.meta.apiPrefix },
      ...Object.entries(catalog.variables).map(([k, v]) => ({ key: k, value: v })),
    ],
    item: moduleOrder
      .filter((moduleName) => grouped.has(moduleName))
      .map((moduleName) => ({
        name: moduleName,
        item: grouped.get(moduleName),
      })),
  };

  mkdirSync(join(root, 'docs'), { recursive: true });
  writeFileSync(outPath, JSON.stringify(collection, null, 2), 'utf8');
  // eslint-disable-next-line no-console
  console.log(`Wrote ${outPath}`);
}

try {
  run();
} catch (e) {
  // eslint-disable-next-line no-console
  console.error(e);
  process.exit(1);
}
