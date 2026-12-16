// Build de producción apuntando al Supabase falso de las pruebas (igual que en CI). En local el
// .env.local apunta al Supabase real, y con ese build las pruebas con sesión no pueden entrar.
// Uso: npm run e2e:build && npm run test:e2e   (después, `npm run build` deja el build normal).
const { spawnSync } = require("node:child_process");
const r = spawnSync("npx", ["next", "build"], {
  stdio: "inherit",
  shell: true,
  env: {
    ...process.env,
    NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:5031",
    NEXT_PUBLIC_SUPABASE_URL: "http://localhost:54321",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "clave-publica-de-prueba",
  },
});
process.exit(r.status ?? 1);
