import { defineConfig } from 'vitest/config'

// Separate from vite.config.ts: tests run in Node and don't need its plugins.
export default defineConfig({
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
})
