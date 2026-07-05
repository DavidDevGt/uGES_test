/// <reference types="vitest" />
import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  resolve: {
    alias: {
      // El módulo virtual de Astro no existe en el runner de vitest: lo aliaseamos a un stub
      'astro:env/server': fileURLToPath(new URL('./tests/stubs/astro-env-server.ts', import.meta.url))
    }
  },
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json'],
      // La lógica pura (application/lib/domain) se cubre con unit tests;
      // la UI y los endpoints se cubren con el E2E de Playwright.
      include: [
        'src/application/**',
        'src/lib/**',
        'src/domain/**',
        'src/infrastructure/repositories.ts'
      ],
      exclude: [
        'src/application/funnel-tracker.ts' // wrapper de posthog-js, solo browser
      ],
      thresholds: {
        branches: 80,
        functions: 80,
        lines: 80,
        statements: 80
      }
    }
  }
});
