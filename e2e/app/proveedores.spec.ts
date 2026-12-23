import { test, expect, elegir, aviso } from "../support/fixtures";

test.describe("Proveedores", () => {
  test("lista, cifras y filtro por categoría", async ({ page, entrarComo }) => {
    await entrarComo("miembro", "/proveedores");
    await expect(page.getByText("Total de proveedores").locator("..")).toContainText("2");
    await elegir(page, "Todas las categorías", "Sonido");
    await expect(page.getByText("Sonido Total").first()).toBeVisible();
    await expect(page.getByText("Catering La Mesa")).toHaveCount(0);
    await page.getByRole("button", { name: "Tabla" }).click();
    await expect(page.getByRole("table")).toContainText("Sonido Total");
  });

  test("crear: pide nombre, categoría y país, y luego lo guarda", async ({ page, entrarComo, api }) => {
    await entrarComo("miembro", "/proveedores");
    await page.getByRole("button", { name: "Nuevo proveedor" }).last().click();
    const formulario = page.getByRole("dialog").filter({ hasText: "Registrar proveedor" });
    await formulario.getByRole("button", { name: "Registrar proveedor" }).click();
    await expect(formulario.locator('[aria-invalid="true"], .text-red').first()).toBeVisible();
    await formulario.getByPlaceholder("Ej. Flash Studios").fill("Luces del Valle");
    await elegir(page, "Seleccionar…", "Sonido");
    await elegir(page, "Seleccionar…", "Colombia");
    await formulario.getByRole("button", { name: "4 de 5" }).click();
    await formulario.getByRole("button", { name: "Registrar proveedor" }).click();
    await expect(aviso(page, "Proveedor agregado")).toBeVisible();
    expect(api.datos.proveedores.find((p) => p.nombre === "Luces del Valle")).toMatchObject({ categoriaId: "cat-sonido", paisId: "pais-co", score: 4 });
  });

  test("presupuesto, cobertura y costo en pesos mexicanos se guardan (capacitación: «restricción de datos»)", async ({ page, entrarComo, api }) => {
    await entrarComo("miembro", "/proveedores");
    await page.getByRole("button", { name: "Editar Catering La Mesa", exact: true }).click();
    const formulario = page.getByRole("dialog").filter({ hasText: "Editar proveedor" }).last();
    const campo = (etiqueta: string) => formulario.getByText(etiqueta, { exact: true }).locator('xpath=following::button[@aria-haspopup="listbox"][1]');
    await campo("Hasta dónde viaja").click();
    await page.getByRole("option", { name: "Solo ciudad", exact: true }).click();
    for (const presupuesto of ["$ Bajo (<20k)", "$$$$ Premium (>500k)"]) {
      await campo("Presupuesto habitual").click();
      await page.getByRole("option", { name: presupuesto, exact: true }).click();
    }
    await formulario.getByLabel("Moneda").selectOption("MXN");
    await formulario.getByLabel("Monto", { exact: true }).pressSequentially("1,500,000.50");
    await expect(formulario.getByLabel("Monto", { exact: true })).toHaveValue("1,500,000.50");
    await formulario.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(aviso(page, "Proveedor actualizado")).toBeVisible();
    expect(api.datos.proveedores.find((p) => p.id === "prov-catering")).toMatchObject({
      presupuesto: "$$$$ Premium (>500k)", cobertura: "Solo ciudad", costoReferenciaValor: 1500000.5, moneda: "MXN",
    });
  });

  test("teléfono y correo sin pulsar Agregar se guardan; el costo anterior se lee bien", async ({ page, entrarComo, api }) => {
    Object.assign(api.datos.proveedores.find((p) => p.id === "prov-catering")!, { costoReferencia: "Depende del menú", costoReferenciaValor: null });
    await entrarComo("miembro", "/proveedores");
    await page.getByRole("button", { name: "Editar Catering La Mesa", exact: true }).click();
    const formulario = page.getByRole("dialog").filter({ hasText: "Editar proveedor" }).last();
    await expect(formulario.getByText("Valor anterior escrito a mano: “Depende del menú”. Escríbelo aquí como número.")).toBeVisible();
    await expect(formulario).not.toContainText("${");
    await formulario.getByPlaceholder("+57 300 000 0000").fill("3001112233");
    await formulario.getByPlaceholder("nombre@empresa.com").fill("ventas@lamesa.example.com");
    await formulario.getByRole("button", { name: /Guardar/ }).click();
    await expect(aviso(page, "Proveedor actualizado")).toBeVisible();
    expect(api.datos.proveedores.find((p) => p.id === "prov-catering")).toMatchObject({
      telefonos: [{ telefono: "3001112233" }],
      emails: [{ email: "ventas@lamesa.example.com" }],
    });
  });

  test("detalle: marcar que trabajo con él y editar la valoración", async ({ page, entrarComo, api }) => {
    await entrarComo("miembro", "/proveedores");
    await page.getByText("Catering La Mesa").first().click();
    const detalle = page.getByRole("dialog").filter({ hasText: "Catering La Mesa" }).first();
    await detalle.getByRole("button", { name: "Estoy trabajando con este proveedor" }).click();
    await expect(detalle.getByRole("button", { name: "Ya no trabajo con este proveedor" })).toBeVisible();
    expect(api.datos.colaboradores.has("prov-catering")).toBe(true);
    await detalle.getByRole("button", { name: "Editar proveedor" }).click();
    const formulario = page.getByRole("dialog").filter({ hasText: "Editar proveedor" }).last();
    await formulario.getByRole("button", { name: "5 de 5" }).click();
    await formulario.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(aviso(page, "Proveedor actualizado")).toBeVisible();
    expect(api.datos.proveedores.find((p) => p.id === "prov-catering")).toMatchObject({ score: 5, version: 2 });
  });

  test("conflicto de edición en proveedores", async ({ page, entrarComo, api }) => {
    await entrarComo("admin", "/proveedores");
    await page.getByRole("button", { name: "Editar Sonido Total", exact: true }).click();
    api.editarPorOtraPersona("proveedores", "prov-sonido", { score: 2 });
    await page.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(page.getByText("Alguien más editó este registro")).toBeVisible();
    await page.getByRole("button", { name: "Ver los cambios" }).click();
    await expect(page.getByRole("dialog", { name: "Alguien más editó este registro" })).toHaveCount(0);
    // Queda abierto el detalle con lo que guardó la otra persona.
    await expect(page.getByRole("dialog").filter({ hasText: "2/5" })).toBeVisible();
  });
  test("cambia el estado desde la tarjeta y desde la tabla, sin abrir el proveedor", async ({ page, entrarComo, api }) => {
    await entrarComo("miembro", "/proveedores");
    await page.getByRole("button", { name: "Estado: Activo. Cambiar", exact: true }).first().click();
    await page.locator("[data-menu-rapido]").getByRole("button", { name: "En evaluación" }).click();
    await expect(aviso(page, /quedó como En evaluación/)).toBeVisible();
    expect(api.datos.proveedores.filter((p) => p.estado === "En evaluación")).toHaveLength(1);

    await page.getByRole("button", { name: "Tabla" }).click();
    await page.getByRole("checkbox", { name: "Seleccionar todos" }).check();
    await page.getByRole("toolbar", { name: "2 seleccionados" }).getByRole("button", { name: "Estado" }).click();
    await page.keyboard.press("3");
    await expect(aviso(page, "2 proveedores quedaron como Pausado")).toBeVisible();
    expect(api.datos.proveedores.every((p) => p.estado === "Pausado")).toBe(true);

    await page.getByRole("button", { name: "Agregar contacto a «Catering La Mesa»" }).click();
    await expect(page.getByRole("dialog").filter({ hasText: "Editar proveedor" }).last()).toBeVisible();
  });

  test("calificar con estrellas desde la tarjeta, sin abrirla, quitar y deshacer", async ({ page, entrarComo, api }) => {
    const prov = api.datos.proveedores.find((p) => p.id === "prov-catering")!;
    Object.assign(prov, { score: null });
    const score = () => api.datos.proveedores.find((p) => p.id === "prov-catering")?.score;
    await entrarComo("miembro", "/proveedores");
    const estrellas = page.getByRole("group", { name: "Calificación de «Catering La Mesa»" });
    await estrellas.getByRole("button", { name: /con 4 de 5/ }).click();
    await expect(aviso(page, "«Catering La Mesa» quedó con 4 de 5 estrellas")).toBeVisible();
    await expect(page.getByText("Ctrl+Z")).toHaveCount(0);
    expect(score()).toBe(4);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.getByRole("button", { name: "Deshacer" }).click();
    await expect.poll(score).toBe(null);
    // Con teclado, y la misma estrella otra vez la quita.
    await estrellas.getByRole("button", { name: /con 2 de 5/ }).press("Enter");
    await expect.poll(score).toBe(2);
    await expect(estrellas.getByRole("button", { name: /con 2 de 5/ })).toHaveAttribute("aria-pressed", "true");
    await expect(estrellas).toHaveAttribute("aria-busy", "false");
    await estrellas.getByRole("button", { name: /con 2 de 5/ }).press("Enter");
    await expect.poll(score).toBe(null);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("cambiar la categoría de varios a la vez y deshacer", async ({ page, entrarComo, api }) => {
    const cats = () => api.datos.proveedores.map((p) => p.categoriaId).sort();
    await entrarComo("admin", "/proveedores");
    await page.getByRole("button", { name: "Tabla" }).click();
    await page.getByRole("checkbox", { name: "Seleccionar todos" }).check();
    await page.getByRole("toolbar", { name: "2 seleccionados" }).getByRole("button", { name: "Categoría" }).click();
    await page.locator("[data-menu-rapido]").getByRole("textbox").fill("sonido");
    await page.keyboard.press("Enter");
    // Solo cambia el que no era ya de esa categoría.
    await expect(aviso(page, "«Catering La Mesa» pasó a Sonido")).toBeVisible();
    expect(cats()).toEqual(["cat-sonido", "cat-sonido"]);
    await expect(page.getByRole("toolbar")).toHaveCount(0);
    await page.getByRole("button", { name: "Deshacer" }).click();
    await expect.poll(cats).toEqual(["cat-catering", "cat-sonido"]);
  });

  test("buscar un país sin tilde encuentra sus proveedores", async ({ page, entrarComo, api }) => {
    const mexico = { id: "pais-mx", nombre: "México", codigoIso: "MX" };
    await page.route(/\/api\/catalogos\/paises$/, (r) => r.fulfill({ json: [{ id: "pais-co", nombre: "Colombia", codigoIso: "CO" }, mexico] }));
    api.datos.proveedores.find((p) => p.id === "prov-catering")!.paisId = "pais-mx";
    await entrarComo("miembro", "/proveedores");
    await page.getByRole("combobox", { name: "Buscar en la vista actual" }).fill("mexico");
    await expect(page.getByText("Catering La Mesa").first()).toBeVisible();
    await expect(page.getByText("Sonido Total")).toHaveCount(0);
  });

  test("si no cargan, las cifras no dicen 0", async ({ page, entrarComo }) => {
    await page.route(/\/api\/proveedores$/, (r) => r.fulfill({ status: 500, json: { statusCode: 500, message: "Ocurrió un error interno" } }));
    await entrarComo("miembro", "/proveedores");
    await expect(page.getByRole("button", { name: "Reintentar" }).first()).toBeVisible();
    await expect(page.getByText("Total de proveedores").locator("..")).toContainText("—");
  });

  test("el formulario no inventa una valoración y quitar las estrellas deja guardar", async ({ page, entrarComo, api }) => {
    await entrarComo("super_admin", "/proveedores");
    await page.getByRole("button", { name: "Nuevo proveedor" }).last().click();
    const nuevo = page.getByRole("dialog").filter({ hasText: "Registrar proveedor" }).last();
    await expect(nuevo.getByRole("button", { name: "3 de 5" })).toHaveAttribute("aria-pressed", "false");
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Editar Sonido Total" }).click();
    const panel = page.getByRole("dialog").last();
    await panel.getByRole("button", { name: "4 de 5" }).click();
    await panel.getByRole("button", { name: /Guardar/ }).last().click();
    await expect.poll(() => api.datos.proveedores.find((p) => p.id === "prov-sonido")?.score).toBe(null);
  });

  test("un borrador vacío de antes no trae de vuelta las 3 estrellas", async ({ page, entrarComo }) => {
    await page.addInitScript(() =>
      window.localStorage.setItem("nexit:draft:proveedor:nuevo", JSON.stringify({ nombre: "", paisId: "", regionId: "", ciudadId: "", categoriaId: "", estado: "Activo", contacto: "", cargoContacto: "", web: "", direccion: "", aforo: "", costoReferencia: "", costoMonto: "", moneda: "COP", score: 3, presupuesto: "", cobertura: "", notas: "", telefonos: [], emails: [], servicioIds: [] })),
    );
    await entrarComo("super_admin", "/proveedores");
    await page.getByRole("button", { name: "Nuevo proveedor" }).last().click();
    const nuevo = page.getByRole("dialog").filter({ hasText: "Registrar proveedor" }).last();
    await expect(nuevo.getByRole("button", { name: "3 de 5" })).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByText("Recuperamos un borrador")).toHaveCount(0);
  });
});
