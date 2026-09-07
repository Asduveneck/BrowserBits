import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // Discover tests co-located with source in any package or app.
    include: ['packages/*/src/**/*.test.ts', 'apps/*/src/**/*.test.ts'],
    // Node environment is correct for logic tests.
    // Chrome globals (chrome.*) must be mocked per-test with vi.stubGlobal.
    environment: 'node',
  },
})
