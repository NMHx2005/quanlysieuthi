# Supermarket Management API

RESTful backend for the supermarket management system (Express.js + TypeScript + MongoDB). See [PROJECT_SPEC.md](PROJECT_SPEC.md) and [DEVELOPMENT_PLAN.md](DEVELOPMENT_PLAN.md).

## Requirements

- Node.js **20+**
- MongoDB **6+** (local or remote)

## Quickstart

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy environment template and edit values:

   ```bash
   cp .env.example .env
   ```

   Set at least `MONGODB_URI` (e.g. `mongodb://127.0.0.1:27017/supermarket_db`).

   **Phase 1 auth:** set `JWT_SECRET` and `JWT_REFRESH_SECRET` to different random strings of **at least 32 characters** (see `.env.example`).

3. Start MongoDB (example with Docker):

   ```bash
   docker run -d --name supermarket-mongo -p 27017:27017 mongo:7
   ```

4. Run in development (watch mode):

   ```bash
   npm run dev
   ```

5. Verify:

   - Health: [http://localhost:3000/api/v1/health](http://localhost:3000/api/v1/health)
   - API docs: [http://localhost:3000/api-docs](http://localhost:3000/api-docs)

## Scripts

| Script       | Description                          |
|-------------|--------------------------------------|
| `npm run dev`   | `tsx watch src/server.ts`            |
| `npm run build` | Compile TypeScript to `dist/`        |
| `npm start`     | Run `node dist/server.js`            |
| `npm test`      | Jest tests                           |
| `npm run seed`  | Insert sample catalog data if `SEED_ENABLED=true` (dev) |
| `npm run seed:demo` | Full demo data (users, catalog, stock, orders) if `SEED_DEMO=true` — see [scripts/README-seed.md](scripts/README-seed.md) |
| `npm run export:openapi` | Write `docs/openapi.json` from Swagger JSDoc |

## Demo data & API test catalog

- **Full seed:** set `SEED_DEMO=true` and run `npm run seed:demo` (see [scripts/README-seed.md](scripts/README-seed.md) for accounts and `DEMO_SEED_PASSWORD`).
- **Route list for Postman/Insomnia:** [docs/api-test-catalog.json](docs/api-test-catalog.json) (paths relative to `API_PREFIX`, default `/api/v1`).

## API prefix

Default base path: **`/api/v1`** (see `API_PREFIX` in `.env`).

## Phase 3 inventory (optional note)

Inventory endpoints live under `/api/v1/locations` and `/api/v1/inventory` (stock, movements, low-stock). A **BullMQ** placeholder for scheduled low-stock checks is in `src/jobs/index.ts`; enable Redis and implement a real worker when you add notifications.
