import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  retries: process.env.CI ? 2 : 0,
  use: {
    baseURL: 'http://localhost:4321',
    // Mobile-first por SPECS §2: el usuario objetivo llega desde el teléfono
    viewport: { width: 390, height: 844 },
    trace: 'on-first-retry'
  },
  webServer: {
    command: 'pnpm dev',
    url: 'http://localhost:4321',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    // Astro 7 detecta entornos de agentes de IA (via `am-i-vibing`) y arranca
    // el dev server en background, saliendo del proceso padre de inmediato —
    // Playwright interpreta eso como "exited early". Este env var fuerza el
    // modo foreground normal sin importar quién invoque el comando.
    env: { ASTRO_DEV_BACKGROUND: '1' }
  }
});
