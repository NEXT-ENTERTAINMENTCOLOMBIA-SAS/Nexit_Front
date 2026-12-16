import { defineConfig, devices } from "@playwright/test";

/**
 * Pruebas de extremo a extremo ("sanitarias"/smoke) contra la app real
 * corriendo (build de producción, `next start`) -- no simulan nada, pegan
 * contra el servidor real. Esto es lo mismo que se verificó a mano con curl
 * y Playwright al escribir src/proxy.ts (docs/31): quedó formalizado acá
 * para que se pueda volver a correr con `npm run test:e2e` cada vez que algo
 * toque el proxy, el login o las páginas protegidas, en vez de tener que
 * repetir la verificación manual cada vez.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  expect: { timeout: 10_000 },
  retries: 0,
  reporter: "list",
  use: {
    baseURL: "http://localhost:4300",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      // Ruta fija del Chromium solo si se pide (PLAYWRIGHT_CHROMIUM_PATH). Antes estaba fija en
      // /opt/pw-browsers/chromium, que no existe en GitHub Actions ni en Windows: ahí se usa el
      // navegador que instala `npx playwright install chromium`.
      use: {
        ...devices["Desktop Chrome"],
        ...(process.env.PLAYWRIGHT_CHROMIUM_PATH
          ? { launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } }
          : {}),
      },
    },
  ],
  // Las pruebas con sesión (e2e/app) usan un Supabase falso en :54321 y simulan el backend dentro
  // del navegador (e2e/support/fake-api.ts). El build tiene que estar hecho con
  // NEXT_PUBLIC_SUPABASE_URL=http://localhost:54321: en CI ya es así; en local, `npm run e2e:build`.
  webServer: [
    {
      command: "node e2e/support/fake-supabase.cjs",
      url: "http://localhost:54321/health",
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command: "npm run start -- -p 4300",
      url: "http://localhost:4300/login",
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
