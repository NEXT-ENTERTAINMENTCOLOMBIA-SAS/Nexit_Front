import { test as base, expect, type Page } from "@playwright/test";
import { simularBackend, type FakeApi, type RolQa } from "./fake-api";

/**
 * Fixture de las pruebas con sesión: cada prueba arranca con un backend simulado nuevo
 * (e2e/support/fake-api.ts) y una función `entrarComo(rol)` que inicia sesión sin pasar por el
 * formulario (el login en sí tiene sus propias pruebas). Al terminar, falla si la app llamó a una
 * ruta del backend que el simulador no conoce o si hubo errores de JavaScript en la página.
 */
const SUPABASE = "http://localhost:54321";

export const test = base.extend<{ api: FakeApi; entrarComo: (rol: RolQa, ruta?: string) => Promise<void>; erroresJs: string[] }>({
  erroresJs: async ({ page }, usar) => {
    const errores: string[] = [];
    page.on("pageerror", (e) => errores.push(e.message));
    await usar(errores);
    expect(errores, `Errores de JavaScript en la página:\n${errores.join("\n")}`).toEqual([]);
  },
  api: async ({ page, erroresJs }, usar) => {
    void erroresJs;
    const api = await simularBackend(page);
    await usar(api);
    expect(api.noSimulado, "La app llamó rutas que el simulador no conoce").toEqual([]);
  },
  entrarComo: async ({ page, context, api }, usar) => {
    void api;
    await usar(async (rol, ruta = "/clientes") => {
      const sesion = await (await fetch(`${SUPABASE}/qa/session?rol=${rol}`)).json();
      const valor = "base64-" + Buffer.from(JSON.stringify(sesion)).toString("base64url");
      await context.addCookies([{ name: "sb-localhost-auth-token", value: valor, domain: "localhost", path: "/" }]);
      await page.goto(ruta);
    });
  },
});

export { expect };

/** Abre un desplegable (el que hoy muestra `actual`) y elige `opcion`. */
export async function elegir(page: Page, actual: string | RegExp, opcion: string) {
  await page.locator('button[aria-haspopup="listbox"]').filter({ hasText: actual }).first().click();
  await page.getByRole("option", { name: opcion, exact: true }).last().click();
}

/** El aviso (toast) que aparece abajo. */
export function aviso(page: Page, texto: string | RegExp) {
  return page.locator('[aria-live]').getByText(texto).first();
}
