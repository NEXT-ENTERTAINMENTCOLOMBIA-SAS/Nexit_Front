import { test, expect } from "../support/fixtures";
import type { Page } from "@playwright/test";

/**
 * Login, código de un solo uso, recuperar contraseña, registro de un invitado y cuentas
 * desactivadas, contra el Supabase falso (e2e/support/fake-supabase.cjs). Contraseña de las
 * cuentas de prueba: Qa-Clave-2026!  Código: 123456
 */
const CLAVE = "Qa-Clave-2026!";

async function abrirLogin(page: Page) {
  await page.goto("/login");
  const entrar = page.getByRole("button", { name: "Entrar", exact: true });
  if (await entrar.isVisible().catch(() => false)) await entrar.click();
}

async function escribirCorreo(page: Page, correo: string) {
  const campo = page.getByPlaceholder("nombre@agencianextmkt.com");
  await campo.fill(correo);
  await campo.press("Enter");
}

test.describe("Acceso", () => {
  test("correo vacío y correo de otro dominio se explican", async ({ page, api }) => {
    void api;
    await abrirLogin(page);
    await page.getByPlaceholder("nombre@agencianextmkt.com").press("Enter");
    await expect(page.getByText("Escribe tu correo.")).toBeVisible();
    await escribirCorreo(page, "alguien@gmail.com");
    await expect(page.getByText(/agencianextmkt\.com/).last()).toBeVisible();
  });

  test("con contraseña: la incorrecta avisa y la correcta entra a Clientes", async ({ page, api }) => {
    void api;
    await abrirLogin(page);
    await escribirCorreo(page, "qa.super@agencianextmkt.com");
    await expect(page.getByText("Bienvenido de nuevo").first()).toBeVisible();
    await page.getByPlaceholder("Tu contraseña").fill("otra-clave");
    await page.getByPlaceholder("Tu contraseña").press("Enter");
    await expect(page.getByText(/Correo o contraseña/i)).toBeVisible();
    await page.getByPlaceholder("Tu contraseña").fill(CLAVE);
    await page.getByPlaceholder("Tu contraseña").press("Enter");
    await expect(page).toHaveURL(/\/inicio$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^(Buenos días|Buenas tardes|Buenas noches), Sara$/);
  });

  test("con código: el incorrecto avisa y el correcto entra", async ({ page, api }) => {
    void api;
    await abrirLogin(page);
    await escribirCorreo(page, "qa.miembro@agencianextmkt.com");
    await expect(page.getByText("Bienvenido de nuevo").first()).toBeVisible();
    // Quien ya tiene contraseña también puede elegir el código (antes lo devolvía a la contraseña).
    await page.getByRole("button", { name: "¿Prefieres iniciar con código?" }).click();
    await page.getByRole("button", { name: "Enviar código" }).click();
    const codigo = page.getByPlaceholder("000000");
    await codigo.fill("111111");
    await codigo.press("Enter");
    await expect(page.getByText(/venció o no es válido/i)).toBeVisible();
    await codigo.fill("123 456");
    await codigo.press("Enter");
    await expect(page).toHaveURL(/\/inicio$/);
  });

  test("recuperar contraseña: las dos deben coincidir y luego entra", async ({ page, api }) => {
    void api;
    await abrirLogin(page);
    await escribirCorreo(page, "qa.admin@agencianextmkt.com");
    await page.getByRole("button", { name: /olvidaste/i }).click();
    const enviar = page.getByRole("button", { name: /Enviar código/ });
    if (await enviar.isVisible().catch(() => false)) await enviar.click();
    await page.getByPlaceholder("000000").fill("123456");
    await page.getByPlaceholder("000000").press("Enter");
    await page.getByPlaceholder("Tu nueva contraseña", { exact: true }).fill("Nueva-Clave-2027!");
    await page.getByPlaceholder("Repite tu nueva contraseña", { exact: true }).fill("Otra-Distinta-2027!");
    await page.getByPlaceholder("Repite tu nueva contraseña", { exact: true }).press("Enter");
    await expect(page.getByText(/no coinciden/i)).toBeVisible();
    await page.getByPlaceholder("Repite tu nueva contraseña", { exact: true }).fill("Nueva-Clave-2027!");
    await page.getByPlaceholder("Repite tu nueva contraseña", { exact: true }).press("Enter");
    await expect(page).toHaveURL(/\/inicio$/);
  });

  test("un enlace de invitación vencido o ya usado explica cómo entrar", async ({ page, api }) => {
    void api;
    await page.goto("/#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired");
    await expect(page.getByText(/El enlace de tu correo ya se usó o venció/)).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  // Usan la misma cuenta invitada del Supabase falso, así que van una después de la otra.
  test.describe("invitado nuevo", () => {
    test.describe.configure({ mode: "serial" });

    test("un invitado nuevo crea su contraseña, completa el perfil y entra", async ({ page, api }) => {
      // Que "nuevo" vuelva a no tener contraseña aunque esta prueba ya haya corrido antes.
      await fetch("http://localhost:54321/qa/reset");
      await abrirLogin(page);
      await escribirCorreo(page, "qa.nuevo@agencianextmkt.com");
      const enviar = page.getByRole("button", { name: "Enviar código" });
      if (await enviar.isVisible().catch(() => false)) await enviar.click();
      await page.getByPlaceholder("000000").fill("123456");
      await page.getByPlaceholder("000000").press("Enter");
      await page.getByPlaceholder(/^Tu (nueva )?contraseña$/).fill("Clave-Nueva-2027!");
      await page.getByPlaceholder(/^Repite tu (nueva )?contraseña$/).fill("Clave-Nueva-2027!");
      await page.getByPlaceholder(/^Repite tu (nueva )?contraseña$/).press("Enter");
      await expect(page).toHaveURL(/\/registro$/);
      await expect(page.getByText("Sara Super te invitó")).toBeVisible();
      await page.getByPlaceholder("Tu nombre").fill("Nora");
      await page.getByPlaceholder("Tu apellido").fill("Nueva");
      await page.getByPlaceholder("Tu apellido").press("Enter");
      await expect(page).toHaveURL(/\/inicio$/);
      expect(api.datos.usuarios.some((u) => u.nombre === "Nora" && u.apellido === "Nueva")).toBe(true);
      expect(api.datos.invitaciones.find((i) => i.id === "inv-nuevo")?.estado).toBe("Aceptada");
    });

    test("el botón del correo de invitación abre el registro, y al terminar entra", async ({ page, api }) => {
      await fetch("http://localhost:54321/qa/reset");
      const sesion = (await (await fetch("http://localhost:54321/qa/session?rol=nuevo")).json()) as { access_token: string; refresh_token: string };
      // Así vuelve Supabase después de validar el enlace del correo.
      await page.goto(`/#access_token=${sesion.access_token}&expires_in=3600&refresh_token=${sesion.refresh_token}&token_type=bearer&type=invite`);
      await expect(page).toHaveURL(/\/registro$/);
      await expect(page.getByText("Sara Super te invitó")).toBeVisible();
      await page.getByPlaceholder("Tu nombre").fill("Nora");
      await page.getByPlaceholder("Tu apellido").fill("Nueva");
      await page.getByPlaceholder("Tu apellido").press("Enter");
      await page.getByPlaceholder("Tu nueva contraseña", { exact: true }).fill("Clave-Nueva-2027!");
      await page.getByPlaceholder("Repite tu nueva contraseña").fill("Clave-Nueva-2027!");
      await page.getByPlaceholder("Repite tu nueva contraseña").press("Enter");
      await expect(page).toHaveURL(/\/inicio$/);
      expect(api.datos.invitaciones.find((i) => i.id === "inv-nuevo")?.estado).toBe("Aceptada");
    });
  });

  test("una cuenta desactivada se saca con aviso", async ({ page, entrarComo }) => {
    await entrarComo("inactivo", "/clientes");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("alert").filter({ hasText: "Tu cuenta está desactivada" })).toBeVisible();
  });

  test("cerrar sesión vuelve al login y ya no deja entrar", async ({ page, entrarComo }) => {
    await entrarComo("miembro", "/clientes");
    await page.getByRole("button", { name: "Cuenta" }).click();
    await page.getByRole("button", { name: "Cerrar sesión" }).first().click();
    await expect(page).toHaveURL(/\/login/);
    await page.goto("/proyectos");
    await expect(page).toHaveURL(/\/login/);
  });
});
