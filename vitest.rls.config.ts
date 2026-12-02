import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['tests/rls/**/*.test.ts'], environment: 'node', fileParallelism: false, testTimeout: 30000 } });
