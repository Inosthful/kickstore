import { defineConfig } from 'vitest/config'

// base à part pour les tests (global-setup et workers en héritent), ils vident les tables qu'ils utilisent
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://kickstore:kickstore@localhost:5432/kickstore_test'

export default defineConfig({
  test: {
    globalSetup: ['tests/global-setup.ts'],
    fileParallelism: false,
    coverage: {
      provider: 'v8',
      include: ['src/**'],
      exclude: ['src/server.ts'],
      thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
    },
  },
})
