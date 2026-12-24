import { defineConfig } from '@playwright/test';

// ASH_QA_URL points the run at a server that is already up; ASH_QA_WORKERS splits it.
const baseURL = process.env.ASH_QA_URL ?? 'http://127.0.0.1:5173';
const workers = Number(process.env.ASH_QA_WORKERS ?? 1);

export default defineConfig({
  testDir: '.',
  testMatch: 'survivor-smoke.spec.mjs',
  timeout: 30_000,
  workers,
  fullyParallel: workers > 1,
  reporter: 'list',
  use: {
    baseURL,
    ...(process.env.CI === 'true' ? {} : { channel: 'chrome' }),
    ...(process.env.ASH_QA_SOFTWARE === '1' ? {
      launchOptions: { args: ['--disable-gpu', '--disable-accelerated-2d-canvas'] }
    } : {}),
    headless: true,
    viewport: { width: 1280, height: 720 },
    screenshot: 'only-on-failure'
  },
  ...(process.env.ASH_QA_URL ? {} : { webServer: {
    command: 'npm run dev -- --host 127.0.0.1',
    url: baseURL,
    reuseExistingServer: true
  } })
});
