import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './tests', testMatch: '**/*.spec.ts', timeout: 120000, fullyParallel: false, workers: 1,
  use: { baseURL: 'http://127.0.0.1:2581', ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, trace: 'retain-on-failure' },
  webServer: { command: 'npm start', env: { PORT: '2581' }, url: 'http://127.0.0.1:2581', reuseExistingServer: false, timeout: 30000 },
});
