import { defineConfig, devices } from '@playwright/test'

const PORT = 3108

export default defineConfig({
  testDir: './tests/year-story',
  timeout: 180_000,
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    ...devices['Desktop Chrome'],
    channel: 'chrome',
  },
  webServer: {
    command: `npx next dev --hostname 127.0.0.1 --port ${PORT}`,
    url: `http://127.0.0.1:${PORT}/dev/story-fixtures?fixture=empty&card=00-durum`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
})
