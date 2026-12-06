import { defineConfig, devices } from '@playwright/test';

/**
 * Configuration Playwright – recette E2E de l'UI CRUD (E3.3).
 *
 * Prérequis : le backend (:3000) et le frontend Vite (:5173) doivent être lancés
 * AVANT `npm run test:e2e` (voir docs/recette/). Aucun serveur n'est démarré ici.
 *
 * Variables optionnelles :
 * - E2E_BASE_URL : URL de l'UI (défaut http://localhost:5173)
 * - E2E_API_URL  : URL de l'API utilisée pour réinitialiser les données entre
 *                  les tests (défaut http://localhost:3000/api, appel direct au backend)
 */
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: !!process.env.CI,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  outputDir: 'test-results',
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5173',
    headless: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
