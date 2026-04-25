import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: false,
    // Set JWT_SECRET before any test file is loaded so lib/jwt doesn't throw.
    env: {
      JWT_SECRET: 'test-secret-do-not-use-in-production',
      NODE_ENV: 'test',
    },
  },
});
