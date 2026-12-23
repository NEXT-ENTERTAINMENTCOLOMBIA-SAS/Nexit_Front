import { test, expect } from "../support/fixtures";

test.describe("Barra superior", () => {
  test("notificaciones: abre, muestra la pendiente y lleva a donde corresponde", async ({ page, entrarComo }) => {
    await entrarComo("admin", "/clientes");
    await page.getByRole("button", { name: "Notificaciones, 1 sin leer" }).click();
    const item = page.getByText("Nueva solicitud de eliminación").first();
    await expect(item).toBeVisible();
    await item.click();
    // Lleva a Usuarios, donde se aprueba o rechaza la solicitud.
    await expect(page).toHaveURL(/\/usuarios$/);
    await expect(page.getByRole("button", { name: "Aprobar y eliminar Constructora del Norte" })).toBeVisible();
  });

  test("Ctrl+K abre el buscador global, encuentra y Escape lo cierra", async ({ page, entrarComo }) => {
    await entrarComo("miembro", "/proveedores");
    await page.keyboard.press("Control+k");
    const buscador = page.getByRole("dialog").filter({ has: page.getByRole("textbox") }).last();
    await buscador.getByRole("textbox").fill("vitalis");
    await expect(buscador.getByText("Grupo Vitalis").first()).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByText("Grupo Vitalis")).toHaveCount(0);
  });

  test("modo oscuro se activa, se recuerda al recargar y se desactiva", async ({ page, entrarComo }) => {
    await entrarComo("miembro", "/clientes");
    await page.getByRole("button", { name: "Cambiar a modo oscuro" }).first().click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.getByRole("button", { name: "Cambiar a modo claro" }).first().click();
    await expect(page.locator("html")).not.toHaveAttribute("data-theme", "dark");
  });
});

test.describe("Celular", () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });

  test("barra inferior, menú Más y botón + para crear", async ({ page, entrarComo }) => {
    await entrarComo("miembro", "/clientes");
    await page.getByRole("button", { name: "Nuevo cliente" }).first().click();
    await expect(page.getByText("Datos del nuevo cliente")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Más" }).click();
    const menu = page.getByRole("dialog", { name: "Más" });
    await expect(menu).toBeVisible();
    // Un miembro no ve las secciones que son solo de administradores.
    await expect(menu.getByRole("link", { name: /Configuración|Usuarios/ })).toHaveCount(0);
    await menu.getByRole("link", { name: /Project Managers/ }).click();
    await expect(page).toHaveURL(/\/project-managers$/);
    await page.getByRole("link", { name: "Proyectos" }).last().click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Gestión de proyectos");
  });

  test("las páginas no se desbordan a lo ancho", async ({ page, entrarComo }) => {
    for (const ruta of ["/clientes", "/proveedores", "/proyectos", "/project-managers", "/usuarios", "/configuracion"]) {
      if (ruta === "/clientes") await entrarComo("admin", ruta);
      else await page.goto(ruta);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const ancho = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(ancho, `${ruta} se sale de la pantalla`).toBeLessThanOrEqual(376);
    }
  });

  test("modo oscuro: las etiquetas de estado, rol y país también se oscurecen", async ({ page, entrarComo }) => {
    await page.addInitScript(() => window.localStorage.setItem("nexit:tema", "dark"));
    await entrarComo("super_admin", "/usuarios");
    const claridad = (texto: string) =>
      page.getByText(texto, { exact: true }).filter({ visible: true }).last().evaluate((el) => {
        const [r, g, b] = getComputedStyle(el.closest("[style*=background]") ?? el).backgroundColor.match(/\d+/g)!.map(Number);
        return Math.max(r, g, b);
      });
    await expect.poll(() => claridad("Activa")).toBeLessThan(120);
    await page.goto("/proveedores");
    await expect.poll(() => claridad("CO")).toBeLessThan(120);
  });
});
