import { defineConfig } from '@playwright/test';

const port = process.env.PLAYWRIGHT_PORT || '43317';
const origin = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.browser.ts',
  retries: 1,
  reporter: 'list',
  use: { baseURL: origin, channel: 'chrome' },
  webServer: {
    command: `npm run start -- --hostname 127.0.0.1 --port ${port}`,
    url: origin + '/login',
  },
});
