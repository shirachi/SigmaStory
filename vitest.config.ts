import { defineConfig } from 'vitest/config';

// Fast, deterministic unit tests for pure simulation logic (`npm run test:unit`).
// The slower integration suites in tests/*.mjs keep running under `npm test`.
export default defineConfig({
  test: {
    include: ['tests/*.test.ts', 'tests/unit/**/*.test.ts'],
    environment: 'node',
    testTimeout: 20_000,
    restoreMocks: true,
  },
});
