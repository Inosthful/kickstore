import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    env: { DATABASE_URL: 'file:./test.db' },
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
