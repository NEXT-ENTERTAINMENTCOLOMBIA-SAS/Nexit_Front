import { test, expect, elegir, aviso } from "../support/fixtures";

test.describe("Proyectos", () => {
  test("cifras que filtran y vistas de tarjetas, tabla y tablero", async ({ page, entrarComo }) => {
    await entrarComo("miembro", "/proyectos");
    await expect(page.getByText("Total de proyectos").locator("..")).toContainText("2");
    await page.getByRole("button", { name: "Filtrar proyectos sin proveedor" }).click();
    await expect(page.getByText("Feria Café Andino").first()).toBeVisible();
    await expect(page.getByText("Lanzamiento Vitalis 2027")).toHaveCount(0);
    await page.getByRole("button", { name: "Ver todos los proyectos" }).click();
    await expect(page.getByText("Lanzamiento Vitalis 2027").first()).toBeVisible();

    await page.getByRole("button", { name: "Tabla" }).click();
    await expect(page.getByRole("table")).toContainText("Lanzamiento Vitalis 2027");
    await page.getByRole("button", { name: "Tablero" }).click();
    const tablero = page.getByRole("list", { name: "Tablero de proyectos por estado" });
    await expect(tablero).toContainText("Propuesta enviada");
    await expect(tablero).toContainText("Feria Café Andino");
  });

  test("filtra por cliente y por Project Manager", async ({ page, entrarComo }) => {
    await entrarComo("admin", "/proyectos");
    await elegir(page, "Todo cliente", "Café Andino");
    await expect(page.getByText("Feria Café Andino").first()).toBeVisible();
    await expect(page.getByText("Lanzamiento Vitalis 2027")).toHaveCount(0);
    await page.getByRole("button", { name: /Limpiar/ }).first().click();
    await elegir(page, "Cualquier Project Manager", "Mario Manager");
    await expect(page.getByText("Lanzamiento Vitalis 2027").first()).toBeVisible();
    await expect(page.getByText("Feria Café Andino")).toHaveCount(0);
  });

  test("crear como miembro: pide nombre y estado; no manda Project Manager", async ({ page, entrarComo, api }) => {
    await entrarComo("miembro", "/proyectos");
    await page.getByRole("button", { name: "Nuevo proyecto" }).last().click();
    const formulario = page.getByRole("dialog").filter({ hasText: "Datos del nuevo proyecto" });
    await formulario.getByRole("button", { name: "Registrar proyecto" }).click();
    await expect(formulario.getByText("El nombre del proyecto es requerido")).toBeVisible();
    await formulario.getByPlaceholder("Ej. Lanzamiento Marca X").fill("Activación Navidad");
    // El error del nombre se va apenas se corrige.
    await expect(formulario.getByText("El nombre del proyecto es requerido")).toHaveCount(0);
    await elegir(page, "Elige un cliente", "Grupo Vitalis");
    await elegir(page, "Elige un estado", "Planeación interna");
    await formulario.getByRole("button", { name: "Registrar proyecto" }).click();
    await expect(aviso(page, "Proyecto agregado")).toBeVisible();
    const post = api.llamadas.find((l) => l.metodo === "POST" && l.ruta === "/api/proyectos");
    expect(post?.cuerpo).toMatchObject({ nombre: "Activación Navidad", clienteId: "cli-vitalis", estadoId: "est-plan" });
    expect((post?.cuerpo as { gerenteId?: unknown }).gerenteId ?? null).toBeNull();
    await expect(formulario.getByText("Planeación interna")).toHaveCount(0);
  });

  test("un miembro del equipo escrito sin pulsar Agregar se guarda", async ({ page, entrarComo, api }) => {
    await entrarComo("miembro", "/proyectos");
    await page.getByRole("button", { name: "Nuevo proyecto" }).last().click();
    const formulario = page.getByRole("dialog").filter({ hasText: "Datos del nuevo proyecto" });
    await formulario.getByPlaceholder("Ej. Lanzamiento Marca X").fill("Activación Navidad");
    await elegir(page, "Elige un estado", "Planeación interna");
    await formulario.getByPlaceholder("Nombre de la persona").fill("Pedro Pérez");
    await formulario.getByPlaceholder("Cargo en el proyecto (Ej. Producción)").fill("Producción");
    await formulario.getByRole("button", { name: "Registrar proyecto" }).click();
    await expect(aviso(page, "Proyecto agregado")).toBeVisible();
    expect(api.datos.proyectos.find((p) => p.nombre === "Activación Navidad")?.equipo).toEqual([
      expect.objectContaining({ nombre: "Pedro Pérez", rol: "Producción" }),
    ]);
  });

  test("crear como admin asignando Project Manager y valor con formato", async ({ page, entrarComo, api }) => {
    await entrarComo("admin", "/proyectos");
    await page.getByRole("button", { name: "Nuevo proyecto" }).last().click();
    const formulario = page.getByRole("dialog").filter({ hasText: "Datos del nuevo proyecto" });
    await formulario.getByPlaceholder("Ej. Lanzamiento Marca X").fill("Congreso Médico");
    await elegir(page, "Elige un estado", "Planeación interna");
    await elegir(page, "Auto-asignar", "Mario Manager");
    const valor = formulario.locator('input[inputmode="numeric"], input[inputmode="decimal"]').first();
    await valor.fill("12500000");
    await expect(valor).toHaveValue(/12\.500\.000/);
    await formulario.getByRole("button", { name: "Registrar proyecto" }).click();
    await expect(aviso(page, "Proyecto agregado")).toBeVisible();
    const post = api.llamadas.find((l) => l.metodo === "POST" && l.ruta === "/api/proyectos");
    expect(post?.cuerpo).toMatchObject({ gerenteId: api.datos.usuarios[2].id, valor: 12500000 });
  });

  test("detalle sin fecha no muestra etiquetas vacías; editar guarda con versión", async ({ page, entrarComo, api }) => {
    await entrarComo("miembro", "/proyectos");
    await page.getByText("Feria Café Andino").first().click();
    const detalle = page.getByRole("dialog").filter({ hasText: "Fechas y ubicación" });
    await expect(detalle).toContainText("Café Andino");
    // Sin fechas cargadas dice "Sin fecha", no una raya suelta.
    await expect(detalle.getByText("Sin fecha").first()).toBeVisible();
    await detalle.getByRole("button", { name: "Editar proyecto" }).click();
    const formulario = page.getByRole("dialog").filter({ hasText: "Editar proyecto" }).last();
    await formulario.getByPlaceholder("Ej. Lanzamiento Marca X").fill("Feria Café Andino 2027");
    await formulario.getByRole("button", { name: /Guardar/ }).click();
    await expect(aviso(page, "Proyecto actualizado")).toBeVisible();
    expect(api.datos.proyectos.find((p) => p.id === "proy-feria")).toMatchObject({ nombre: "Feria Café Andino 2027", version: 2 });
    // Mientras se cierra, el formulario no cambia a "Datos del nuevo proyecto".
    await expect(page.getByText("Datos del nuevo proyecto")).toHaveCount(0);
  });

  test("Escape cierra primero el desplegable y después el formulario", async ({ page, entrarComo }) => {
    await entrarComo("miembro", "/proyectos");
    await page.getByRole("button", { name: "Nuevo proyecto" }).last().click();
    const formulario = page.getByRole("dialog").filter({ hasText: "Datos del nuevo proyecto" });
    await formulario.locator('button[aria-haspopup="listbox"]').filter({ hasText: "Elige un estado" }).click();
    await expect(page.getByRole("option", { name: "Planeación interna", exact: true })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("option", { name: "Planeación interna", exact: true })).toHaveCount(0);
    await expect(formulario).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog").filter({ hasText: "Datos del nuevo proyecto" })).toHaveCount(0);
  });

  test("tablero: arrastrar una tarjeta cambia el estado", async ({ page, entrarComo, api }) => {
    await entrarComo("admin", "/proyectos");
    await page.getByRole("button", { name: "Tablero" }).click();
    const tablero = page.getByRole("list", { name: "Tablero de proyectos por estado" });
    const tarjeta = tablero.locator("[draggable=true]").filter({ hasText: "Feria Café Andino" });
    const destino = tablero.getByRole("listitem").filter({ hasText: "En curso" });
    await tarjeta.dragTo(destino);
    await expect.poll(() => api.datos.proyectos.find((p) => p.id === "proy-feria")?.estadoId).toBe("est-curso");
    await expect(destino).toContainText("Feria Café Andino");
  });

  test("conflicto de edición en proyectos", async ({ page, entrarComo, api }) => {
    await entrarComo("admin", "/proyectos");
    await page.getByText("Lanzamiento Vitalis 2027").first().click();
    await page.getByRole("dialog").filter({ hasText: "Fechas y ubicación" }).getByRole("button", { name: "Editar proyecto" }).click();
    api.editarPorOtraPersona("proyectos", "proy-lanzamiento", { porcentajeAvance: 70 });
    await page.getByRole("dialog").filter({ hasText: "Editar proyecto" }).last().getByRole("button", { name: /Guardar/ }).click();
    await expect(page.getByRole("dialog", { name: "Alguien más editó este registro" })).toBeVisible();
    await page.getByRole("button", { name: "Seguir editando" }).click();
    await expect(page.getByRole("dialog", { name: "Alguien más editó este registro" })).toHaveCount(0);
    await expect(page.getByRole("dialog").filter({ hasText: "Editar proyecto" }).last()).toBeVisible();
  });
});
