import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const serverRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// Load server/.env when present (built into Node, no dotenv dependency needed).
const envFile = resolve(serverRoot, '.env');
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

function parsePort(value: string | undefined, fallback: number): number {
  const port = Number(value);
  return Number.isInteger(port) && port > 0 && port < 65536 ? port : fallback;
}

export const config = {
  port: parsePort(process.env.PORT, 4000),
  host: process.env.HOST ?? 'localhost',
  /** Relative paths are resolved from the server/ folder. */
  dbPath: resolve(serverRoot, process.env.DB_PATH ?? './data/notenest.db'),
  corsOrigins: (process.env.CLIENT_ORIGIN ?? 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  serveClient: process.env.SERVE_CLIENT === 'true',
  clientDist: resolve(serverRoot, '../client/dist'),
};
