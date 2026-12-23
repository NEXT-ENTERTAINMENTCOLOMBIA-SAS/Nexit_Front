import type { Page } from "@playwright/test";
import { test, expect } from "../support/fixtures";

/**
 * Cómo se adapta la app a cada tamaño de pantalla: celular, tablet (vertical y horizontal),
 * portátil y monitor grande. En cada uno, cada sección debe caber a lo ancho, mostrar el menú que
 * corresponde (barra inferior en pantallas chicas, riel lateral en grandes) y abrir sus formularios
 * sin que se salgan de la pantalla.
 */
const TAMANOS = [
  { nombre: "celular", width: 375, height: 812, movil: true },
  { nombre: "celular grande", width: 430, height: 932, movil: true },
  { nombre: "tablet vertical", width: 768, height: 1024, movil: true },
  { nombre: "tablet horizontal", width: 1024, height: 768, movil: false },
  { nombre: "portátil", width: 1366, height: 768, movil: false },
  { nombre: "monitor grande", width: 1920, height: 1080, movil: false },
];

const SECCIONES = [
  { ruta: "/inicio", titulo: /^Buen/ },
  { ruta: "/clientes", titulo: "Gestión de clientes", crear: "Nuevo cliente", formulario: "Datos del nuevo cliente" },
  { ruta: "/proveedores", titulo: "Gestión de proveedores", crear: "Nuevo proveedor", formulario: "Registrar proveedor" },
  { ruta: "/proyectos", titulo: "Gestión de proyectos", crear: "Nuevo proyecto", formulario: "Datos del nuevo proyecto" },
  { ruta: "/project-managers", titulo: "Project Managers" },
  { ruta: "/usuarios", titulo: "Gestión de usuarios" },
  { ruta: "/configuracion", titulo: /Configuración/ },
];

async function anchoDeLaPagina(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth);
}

for (const t of TAMANOS) {
  test.describe(`Pantalla: ${t.nombre} (${t.width}×${t.height})`, () => {
    test.use({ viewport: { width: t.width, height: t.height }, hasTouch: t.movil });

    test("cada sección cabe a lo ancho y muestra el menú que corresponde", async ({ page, entrarComo, api }) => {
      // Nombres largos, como los reales: con nombres cortos Inicio cabía y en producción se desbordaba.
      for (const p of api.datos.proyectos) Object.assign(p, { nombre: `${p.nombre} CONGRESO COLOMBIANO DE ANESTESIOLOGIA Y REANIMACION`, proveedorIds: [], gerenteId: null });
      await page.addInitScript(() => window.localStorage.setItem("nexit:inicio-alcance", "equipo"));
      await entrarComo("super_admin", "/clientes");
      for (const s of SECCIONES) {
        await page.goto(s.ruta);
        await expect(page.getByRole("heading", { level: 1, name: s.titulo })).toBeVisible();
        // Deja que terminen de cargar las listas antes de medir.
        await page.waitForLoadState("networkidle");
        expect(await anchoDeLaPagina(page), `${s.ruta} se sale a lo ancho`).toBeLessThanOrEqual(t.width);

        const barraInferior = page.getByRole("navigation", { name: "Navegación principal" });
        if (t.movil) {
          await expect(barraInferior).toBeVisible();
          const caja = await barraInferior.boundingBox();
          expect(caja!.y + caja!.height, "la barra inferior queda pegada abajo").toBeGreaterThanOrEqual(t.height - 2);
        } else {
          await expect(barraInferior).toBeHidden();
          await expect(page.getByRole("link", { name: /Clientes/ }).first()).toBeVisible();
        }
      }
    });

    test("los formularios para crear caben en la pantalla y se pueden cerrar", async ({ page, entrarComo }) => {
      await entrarComo("super_admin", "/clientes");
      for (const s of SECCIONES.filter((x) => x.crear)) {
        await page.goto(s.ruta);
        await page.getByRole("button", { name: s.crear! }).last().click();
        const panel = page.getByRole("dialog").filter({ hasText: s.formulario! }).last();
        await expect(panel).toBeVisible();
        // El panel entra deslizándose: se mide cuando terminó de entrar.
        await expect
          .poll(async () => {
            const c = await panel.boundingBox();
            return c ? Math.round(c.x + c.width) : Infinity;
          }, { message: `${s.ruta}: el formulario se sale por la derecha` })
          .toBeLessThanOrEqual(t.width + 1);
        const caja = await panel.boundingBox();
        expect(caja!.x, `${s.ruta}: el formulario se sale por la izquierda`).toBeGreaterThanOrEqual(-1);
        // El botón de guardar se puede alcanzar.
        const guardar = panel.getByRole("button", { name: /Registrar|Guardar/ }).last();
        await guardar.scrollIntoViewIfNeeded();
        await expect(guardar).toBeInViewport();
        await page.keyboard.press("Escape");
        await expect(page.getByRole("dialog").filter({ hasText: s.formulario! })).toHaveCount(0);
      }
    });

    test("los textos no quedan cortados en las tarjetas de cifras", async ({ page, entrarComo }) => {
      await entrarComo("admin", "/proyectos");
      await expect(page.getByText("Total de proyectos")).toBeVisible();
      const cortados = await page.evaluate(() =>
        [...document.querySelectorAll("main *")]
          .filter((e) => e.children.length === 0 && (e.textContent ?? "").trim().length > 0)
          .filter((e) => {
            const r = e.getBoundingClientRect();
            if (r.width === 0 || r.right <= window.innerWidth + 1) return false;
            // Lo que queda dentro de un contenedor con desplazamiento horizontal (la tabla) no está cortado.
            for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
              if (["auto", "scroll"].includes(getComputedStyle(p).overflowX)) return false;
            }
            return true;
          })
          .map((e) => (e.textContent ?? "").trim().slice(0, 40)),
      );
      expect(cortados, "textos que se salen de la pantalla").toEqual([]);
    });
  });
}

test.describe("Girar el celular", () => {
  test("al pasar de vertical a horizontal la página se reacomoda", async ({ page, entrarComo }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await entrarComo("miembro", "/proyectos");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await anchoDeLaPagina(page)).toBeLessThanOrEqual(390);
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await anchoDeLaPagina(page)).toBeLessThanOrEqual(844);
  });
});

test.describe("Zoom del navegador al 200%", () => {
  // Una persona con baja visión que agranda el texto: equivale a una ventana de la mitad de ancho.
  test.use({ viewport: { width: 640, height: 400 } });
  test("Clientes sigue usable", async ({ page, entrarComo }) => {
    await entrarComo("miembro", "/clientes");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await anchoDeLaPagina(page)).toBeLessThanOrEqual(640);
    await page.getByRole("button", { name: "Nuevo cliente" }).last().click();
    await expect(page.getByText("Datos del nuevo cliente")).toBeVisible();
  });
});
