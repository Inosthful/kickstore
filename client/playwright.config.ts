import { defineConfig, devices } from '@playwright/test'

const ci = !!process.env.CI

// ports à part pour ne pas tomber sur les serveurs de dev
const api = 'http://localhost:3001'
const database = process.env.E2E_DATABASE_URL ?? 'postgresql://kickstore:kickstore@localhost:5432/kickstore_e2e'
const front = 'http://localhost:5174'

export default defineConfig({
  testDir: 'tests/e2e',
  // les parcours partagent la même base, on les passe un par un
  workers: 1,
  retries: ci ? 1 : 0,
  reporter: ci ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: front,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      // le seed vide la base avant de la remplir, chaque lancement repart des mêmes données
      command: 'npm run db:push && npm run db:seed && npm start',
      cwd: '../api',
      url: `${api}/openapi.yaml`,
      env: { DATABASE_URL: database, PORT: '3001', FRONT_URL: front },
      reuseExistingServer: !ci,
    },
    {
      // build de prod servi tel quel, pour tester aussi la CSP
      command: 'npx vite build && npx vite preview --port 5174 --strictPort',
      url: front,
      env: { VITE_API_URL: api },
      reuseExistingServer: !ci,
      timeout: 120_000,
    },
  ],
})
