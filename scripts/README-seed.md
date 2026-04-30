# Database seed scripts

## Minimal catalog (`npm run seed`)

Inserts one brand, category, supplier, and product when:

```bash
SEED_ENABLED=true npm run seed
```

Requires `MONGODB_URI`. Disabled when `NODE_ENV=production`.

Implementation: [`seed-master-data.ts`](seed-master-data.ts).

## Full demo dataset (`npm run seed:demo`)

For teaching / QA: users per internal role, category tree, ~12 SKUs, stock receipts, promotions, two demo customers, one POS order (checkout + paid + loyalty), one online order (confirmed for PayOS).

```bash
SEED_DEMO=true npm run seed:demo
```

- Requires `MONGODB_URI`.
- Disabled when `NODE_ENV=production`.
- Password for all demo users: `DEMO_SEED_PASSWORD` (default `DemoPass123!`).
- Idempotent: removes previous demo rows keyed by `demo-seed-*`, `@demo.local` emails, `DEMO-*` codes/SKUs, `0900DEMO*` phones, then recreates.

Demo accounts (internal):

| Email | Role |
|-------|------|
| demo.admin@demo.local | Admin |
| demo.manager@demo.local | Manager |
| demo.staff@demo.local | Staff |
| demo.cashier@demo.local | Cashier |

Customers (staff-created profiles): phones `0900DEMO001`, `0900DEMO002`.

Location code for seeded stock and orders: `DEMO-LOC-STORE-A`.

## Export OpenAPI JSON

```bash
npm run export:openapi
```

Writes [`docs/openapi.json`](../docs/openapi.json) from Swagger JSDoc. Some routes may be missing if not yet documented in JSDoc; use [`docs/api-test-catalog.json`](../docs/api-test-catalog.json) for a hand-maintained full route list for testing.
