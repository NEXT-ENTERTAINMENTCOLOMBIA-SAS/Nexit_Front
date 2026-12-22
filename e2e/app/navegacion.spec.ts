import { test, expect } from "../support/fixtures";

const SECCIONES = [
  { ruta: "/clientes", titulo: "Gestión de clientes", ve: "Grupo Vitalis" },
  { ruta: "/proveedores", titulo: "Gestión de proveedores", ve: "Sonido Total" },
  { ruta: "/proyectos", titulo: "Gestión de proyectos", ve: "Lanzamiento Vitalis 2027" },
  { ruta: "/project-managers", titulo: "Project Managers", ve: "Mario Manager" },
  { ruta: "/usuarios", titulo: "Gestión de usuarios", ve: "qa.admin@agencianextmkt.com" },
  { ruta: "/configuracion", titulo: "Configuración", ve: "Roles" },
];

test.describe("cada sección carga con sus datos (super admin)", () => {
  for (const s of SECCIONES) {
    test(s.ruta, async ({ page, entrarComo }) => {
      await entrarComo("super_admin", s.ruta);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(s.titulo);
      await expect(page.getByText(s.ve).filter({ visible: true }).first()).toBeVisible();
    });
  }
});

test("el menú lateral lleva a cada sección sin recargar", async ({ page, entrarComo, api }) => {
  await entrarComo("super_admin", "/clientes");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Gestión de clientes");
  for (const s of SECCIONES.slice(1)) {
    await page.getByRole("navigation").getByRole("link", { name: new RegExp(s.titulo.replace("Gestión de ", ""), "i") }).first().click();
    await expect(page).toHaveURL(new RegExp(s.ruta + "$"));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(s.titulo);
  }
  expect(api.llamadas.filter((l) => l.ruta === "/api/usuarios/me").length).toBeLessThanOrEqual(2);
});
