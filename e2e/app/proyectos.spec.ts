import { test, expect, elegir, aviso } from "../support/fixtures";

test.describe("Proyectos", () => {
  test("cifras que filtran y vistas de tabla y tablero (sin Tarjetas ni Vistas)", async ({ page, entrarComo }) => {
    await entrarComo("miembro", "/proyectos");
    await expect(page.getByText("Total de proyectos").locator("..")).toContainText("2");
    await page.getByRole("button", { name: "Filtrar proyectos sin proveedor" }).click();
    await expect(page.getByText("Feria Café Andino").first()).toBeVisible();
    await expect(page.getByText("Lanzamiento Vitalis 2027")).toHaveCount(0);
    await page.getByRole("button", { name: "Ver todos los proyectos" }).click();
    await expect(page.getByText("Lanzamiento Vitalis 2027").first()).toBeVisible();

    await expect(page.getByRole("button", { name: "Tarjetas" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Vistas" })).toHaveCount(0);
    // La tabla es la vista por defecto, con la columna «Project Manager» (antes «Ejecutivo»).
    await expect(page.getByRole("table")).toContainText("Lanzamiento Vitalis 2027");
    await expect(page.getByRole("columnheader", { name: "Project Manager" })).toBeVisible();
    await page.getByRole("button", { name: "Tabla" }).click();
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

  test("tabla: cambiar el estado desde la fila, con números, y deshacer", async ({ page, entrarComo, api }) => {
    await entrarComo("miembro", "/proyectos");
    const fila = page.getByRole("row", { name: "Feria Café Andino" });
    await fila.getByRole("button", { name: /Estado: Planeación interna/ }).click();
    const menu = page.locator("[data-menu-rapido]");
    await expect(menu).toContainText("Cambiar estado de 1 proyecto");
    // Los estados salen del catálogo, en orden: el 3 es «En curso».
    await page.keyboard.press("3");
    await expect(aviso(page, "«Feria Café Andino» pasó a En curso")).toBeVisible();
    expect(api.datos.proyectos.find((p) => p.id === "proy-feria")?.estadoId).toBe("est-curso");
    await page.getByRole("button", { name: /Deshacer/ }).click();
    await expect(aviso(page, "Cambio deshecho")).toBeVisible();
    expect(api.datos.proyectos.find((p) => p.id === "proy-feria")?.estadoId).toBe("est-plan");
  });

  test("tabla con teclado: flechas, S y Enter", async ({ page, entrarComo, api }) => {
    await entrarComo("miembro", "/proyectos");
    await expect(page.getByRole("table")).toContainText("Feria Café Andino");
    await page.getByRole("heading", { level: 1 }).click();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowUp");
    const activa = page.locator("tbody tr[tabindex='0']");
    const nombre = (await activa.getAttribute("aria-label")) ?? "";
    await page.keyboard.press("s");
    await expect(page.locator("[data-menu-rapido]")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("[data-menu-rapido]")).toHaveCount(0);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog").filter({ hasText: "Fechas y ubicación" })).toContainText(nombre);
    void api;
  });

  test("tabla: seleccionar varios y asignar Project Manager y proveedor a todos (admin)", async ({ page, entrarComo, api }) => {
    await entrarComo("admin", "/proyectos");
    await page.getByRole("checkbox", { name: "Seleccionar todos los de esta página" }).check();
    const barra = page.getByRole("toolbar", { name: "2 seleccionados" });
    await expect(barra).toBeVisible();
    await barra.getByRole("button", { name: /Project Manager/ }).click();
    const menu = page.locator("[data-menu-rapido]");
    await expect(menu).toContainText("Asignar Project Manager a 2 proyectos");
    await menu.getByRole("textbox").fill("Mia");
    await menu.getByRole("textbox").press("Enter");
    await expect(aviso(page, "Mia Miembro quedó como Project Manager de 2 proyectos")).toBeVisible();
    expect(api.datos.proyectos.every((p) => p.gerenteId === "44444444-4444-4444-4444-444444444444")).toBe(true);

    await page.getByRole("checkbox", { name: "Seleccionar todos los de esta página" }).check();
    await page.getByRole("toolbar").getByRole("button", { name: /Proveedor/ }).click();
    await page.locator("[data-menu-rapido]").getByRole("button", { name: /Catering La Mesa/ }).click();
    await expect(aviso(page, "Catering La Mesa quedó en 2 proyectos")).toBeVisible();
    expect(api.datos.proyectos.every((p) => (p.proveedorIds as string[]).includes("prov-catering"))).toBe(true);
  });

  test("un miembro no ve cómo asignar Project Manager en la tabla", async ({ page, entrarComo }) => {
    await entrarComo("miembro", "/proyectos");
    await expect(page.getByRole("table")).toContainText("Feria Café Andino");
    await expect(page.getByRole("button", { name: "Asignar Project Manager" })).toHaveCount(0);
  });

  test("tablero: «Mover a…» sin arrastrar (botón y tecla M)", async ({ page, entrarComo, api }) => {
    await entrarComo("admin", "/proyectos");
    await page.getByRole("button", { name: "Tablero" }).click();
    await page.getByRole("button", { name: "Mover «Feria Café Andino» a otro estado" }).click();
    await page.locator("[data-menu-rapido]").getByRole("button", { name: /En curso/ }).click();
    await expect.poll(() => api.datos.proyectos.find((p) => p.id === "proy-feria")?.estadoId).toBe("est-curso");
    await expect(aviso(page, "«Feria Café Andino» pasó a En curso")).toBeVisible();

    const tarjeta = page.getByRole("list", { name: "Tablero de proyectos por estado" }).locator("article", { hasText: "Lanzamiento Vitalis 2027" });
    await tarjeta.focus();
    await page.keyboard.press("m");
    await page.keyboard.press("1");
    await expect.poll(() => api.datos.proyectos.find((p) => p.id === "proy-lanzamiento")?.estadoId).toBe("est-plan");
  });

  test("el Project Manager califica a un proveedor en su proyecto y las estrellas del proveedor son el promedio", async ({ page, entrarComo, api }) => {
    Object.assign(api.datos.proyectos.find((p) => p.id === "proy-feria")!, {
      proveedorIds: ["prov-sonido"], calificacionesProveedores: [{ proveedorId: "prov-sonido", calificacion: 2 }],
    });
    await entrarComo("manager", "/proyectos?open=proy-lanzamiento");
    const estrellas = page.getByRole("group", { name: "Calificación de «Sonido Total» en este proyecto" });
    await estrellas.getByRole("button", { name: /con 5 de 5/ }).click();
    await expect(aviso(page, "«Sonido Total» quedó con 5 de 5 en este proyecto")).toBeVisible();
    await expect(estrellas.getByRole("button", { name: /con 5 de 5/ })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("3.5/5 en general")).toBeVisible();
    // Las estrellas puestas a mano no se tocan.
    expect(api.datos.proveedores.find((p) => p.id === "prov-sonido")).toMatchObject({ score: 4, scoreProyectos: 3.5, proyectosCalificados: 2 });

    // En Proveedores se ve el promedio y ya no se edita desde la tarjeta.
    await page.goto("/proveedores");
    await expect(page.getByText("3.5", { exact: true })).toBeVisible();
    await expect(page.getByText("2 proyectos", { exact: true })).toBeVisible();
    await expect(page.getByRole("group", { name: "Calificación de «Sonido Total»" })).toHaveCount(0);
    await expect(page.getByRole("group", { name: "Calificación de «Catering La Mesa»" })).toBeVisible();
  });

  test("quien no es el Project Manager ve las estrellas del proyecto pero no las cambia", async ({ page, entrarComo, api }) => {
    Object.assign(api.datos.proyectos.find((p) => p.id === "proy-lanzamiento")!, { calificacionesProveedores: [{ proveedorId: "prov-sonido", calificacion: 4 }] });
    await entrarComo("miembro", "/proyectos?open=proy-lanzamiento");
    const detalle = page.getByRole("dialog").filter({ hasText: "Proveedores asignados" });
    await expect(detalle.getByRole("img", { name: "4 de 5" })).toBeVisible();
    await expect(detalle.getByRole("group", { name: /en este proyecto/ })).toHaveCount(0);
  });

  test("el tablero avisa y deja reintentar si no cargaron los estados", async ({ page, entrarComo }) => {
    let falla = true;
    await page.route(/\/api\/catalogos\/estados-proyecto$/, (r) => (falla ? r.fulfill({ status: 500, json: { statusCode: 500, message: "Ocurrió un error interno" } }) : r.fallback()));
    await entrarComo("miembro", "/proyectos");
    await page.getByRole("button", { name: "Tablero" }).click();
    const reintentar = page.getByRole("button", { name: "Reintentar" }).first();
    await expect(reintentar).toBeVisible();
    falla = false;
    await reintentar.click();
    await expect(page.getByRole("list", { name: "Tablero de proyectos por estado" }).getByRole("heading", { name: "Planeación interna" })).toBeVisible();
  });
});
