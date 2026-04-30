/**
 * Writes Swagger/OpenAPI spec from swagger-jsdoc to docs/openapi.json.
 * Run: npm run export:openapi
 */
import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';

import { swaggerSpec } from '../src/config/swagger';

function run(): void {
  const outDir = join(process.cwd(), 'docs');
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, 'openapi.json');
  writeFileSync(outPath, JSON.stringify(swaggerSpec, null, 2), 'utf8');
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
