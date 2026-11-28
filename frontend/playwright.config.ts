import { defineConfig } from '@playwright/test';

const origin = 'http://127.0.0.1:43317';

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.browser.ts',
  reporter: 'list',
  use: { baseURL: origin, channel: 'chrome' },
  webServer: {
    command: 'npm run start -- --hostname 127.0.0.1 --port 43317',
    url: origin + '/login',
  },
});
