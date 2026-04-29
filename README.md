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

## API prefix

Default base path: **`/api/v1`** (see `API_PREFIX` in `.env`).
