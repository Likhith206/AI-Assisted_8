import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests run against an isolated stack: its own API port, its own
 * Vite port and its own SQLite file, so your development notes are untouched.
 *
 * Browser: on Windows we use the installed Microsoft Edge (no download needed).
 * Elsewhere run `npx playwright install chromium` once, or set PW_CHANNEL.
 */
const API_PORT = 4555;
const WEB_PORT = 5555;
const channel = process.env.PW_CHANNEL ?? (process.platform === 'win32' ? 'msedge' : undefined);

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    channel,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel, viewport: { width: 1366, height: 860 } }, testIgnore: /mobile\.spec\.ts/ },
    { name: 'mobile', use: { ...devices['Pixel 7'], channel }, testMatch: /mobile\.spec\.ts/ },
  ],
  webServer: [
    {
      command: 'npm run dev -w server',
      url: `http://localhost:${API_PORT}/health`,
      env: { PORT: String(API_PORT), DB_PATH: './data/e2e.db', NODE_ENV: 'test' },
      reuseExistingServer: false,
    },
    {
      command: `npm run dev -w client -- --port ${WEB_PORT} --strictPort --bypass-lock`,
      url: `http://localhost:${WEB_PORT}`,
      env: { VITE_PROXY_TARGET: `http://localhost:${API_PORT}` },
      reuseExistingServer: false,
    },
  ],
});
