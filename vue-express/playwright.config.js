// Playwright: ροές (e2e) και προσβασιμότητα (axe) πάνω σε backend + Vite που τρέχουν.
//   npm run dev                (σε άλλο terminal)
//   npx playwright install chromium   (μία φορά)
//   npm run test:e2e
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  globalSetup: './tests/global-setup.js',
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:5173',
    locale: 'el-GR',
    timezoneId: 'Europe/Athens',
    trace: 'retain-on-failure',
    // Τοπικά μπορείτε να χρησιμοποιήσετε το Chrome του υπολογιστή: CHROME_PATH=...
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
  },
  projects: [
    { name: 'mobile', use: { ...devices['Pixel 7'], browserName: 'chromium' } },
    { name: 'desktop', use: { viewport: { width: 1280, height: 900 }, browserName: 'chromium' } },
  ],
});
