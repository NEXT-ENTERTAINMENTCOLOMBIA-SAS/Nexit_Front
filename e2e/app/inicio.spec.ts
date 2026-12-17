import { test, expect, aviso } from "../support/fixtures";

test.describe("Inicio", () => {
  test("es el primer acceso del menú y saluda con lo pendiente", async ({ page, entrarComo }) => {
    await entrarComo("super_admin", "/inicio");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^(Buenos días|Buenas tardes|Buenas noches), Sara\. Hay \d+ cosas? por resolver\.$/);
    const enlaces = page.getByRole("navigation").first().getByRole("link");
    await expect(enlaces.first()).toHaveAttribute("href", "/inicio");
    // La solicitud de eliminación que espera al admin sale aunque no sea "mi" proyecto.
    await expect(page.getByText("Solicitud para eliminar «Constructora del Norte»")).toBeVisible();
  });

  test("Todo el equipo muestra los proyectos de todos y los indicadores llevan a Proyectos filtrado", async ({ page, entrarComo }) => {
    await entrarComo("super_admin", "/inicio");
    await page.getByRole("radio", { name: "Todo el equipo" }).click();
    await expect(page.getByText("Feria Café Andino no tiene proveedor")).toBeVisible();
    await expect(page.getByText("Feria Café Andino no tiene Project Manager")).toBeVisible();
    await page.getByRole("link", { name: /^Sin proveedor: 1\./ }).click();
    await expect(page).toHaveURL(/\/proyectos\?.*alerta=sinProveedor/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Gestión de proyectos");
  });

  test("asigna un proveedor sin abrir el proyecto y se puede deshacer", async ({ page, entrarComo, api }) => {
    await entrarComo("super_admin", "/inicio");
    await page.getByRole("radio", { name: "Todo el equipo" }).click();
    const fila = page.getByRole("listitem").filter({ hasText: "Feria Café Andino no tiene proveedor" });
    await fila.getByRole("button", { name: /Asignar/ }).click();
    const menu = page.locator("[data-menu-rapido]");
    await menu.getByRole("textbox").fill("sonido");
    await menu.getByRole("textbox").press("Enter");
    await expect(aviso(page, "Sonido Total quedó en «Feria Café Andino»")).toBeVisible();
    expect(api.datos.proyectos.find((p) => p.id === "proy-feria")?.proveedorIds).toEqual(["prov-sonido"]);
    await expect(page.getByText("Feria Café Andino no tiene proveedor")).toHaveCount(0);

    await page.keyboard.press("Control+z");
    await expect(aviso(page, "Cambio deshecho")).toBeVisible();
    expect(api.datos.proyectos.find((p) => p.id === "proy-feria")?.proveedorIds).toEqual([]);
  });

  test("teclado: J/K recorren la lista y P asigna Project Manager", async ({ page, entrarComo, api }) => {
    await entrarComo("super_admin", "/inicio");
    await page.getByRole("radio", { name: "Todo el equipo" }).click();
    await expect(page.getByText("Feria Café Andino no tiene Project Manager")).toBeVisible();
    await page.locator("body").click({ position: { x: 5, y: 300 } });
    // Baja con J hasta la fila del Project Manager.
    for (let i = 0; i < 5; i++) {
      const activa = page.locator("li[tabindex='0']");
      if ((await activa.textContent())?.includes("no tiene Project Manager")) break;
      await page.keyboard.press("j");
    }
    await page.keyboard.press("p");
    const menu = page.locator("[data-menu-rapido]");
    await expect(menu).toBeVisible();
    await menu.getByRole("textbox").fill("Mario");
    await menu.getByRole("textbox").press("Enter");
    await expect(aviso(page, /Mario Manager es Project Manager de «Feria Café Andino»/)).toBeVisible();
    expect(api.datos.proyectos.find((p) => p.id === "proy-feria")?.gerenteId).toBe("33333333-3333-3333-3333-333333333333");
  });

  test("Mis tareas: A enfoca el campo y la tarea queda guardada al volver", async ({ page, entrarComo }) => {
    await entrarComo("miembro", "/inicio");
    await expect(page.getByRole("heading", { name: "Mis tareas" })).toBeVisible();
    await page.locator("body").click({ position: { x: 5, y: 300 } });
    await page.keyboard.press("a");
    await page.keyboard.type("Llamar al proveedor de sonido");
    await page.keyboard.press("Enter");
    await expect(page.getByText("Llamar al proveedor de sonido")).toBeVisible();
    await page.reload();
    await expect(page.getByText("Llamar al proveedor de sonido")).toBeVisible();
    await page.getByRole("checkbox", { name: /Marcar «Llamar al proveedor de sonido» como hecha/ }).check();
    await expect(page.getByRole("checkbox", { name: /Llamar al proveedor/ })).toBeChecked();
  });

  test("los atajos de una tecla se pueden desactivar", async ({ page, entrarComo }) => {
    await entrarComo("miembro", "/inicio");
    await page.getByRole("button", { name: "Cuenta" }).click();
    await page.getByRole("switch", { name: /Atajos de una tecla/ }).click();
    await page.keyboard.press("Escape");
    await page.locator("body").click({ position: { x: 5, y: 300 } });
    await page.keyboard.press("a");
    await expect(page.getByRole("textbox", { name: "Nueva tarea" })).not.toBeFocused();
  });
});
