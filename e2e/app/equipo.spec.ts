import { test, expect, aviso } from "../support/fixtures";
import { IDS } from "../support/fake-api";

test.describe("Usuarios y solicitudes (admin)", () => {
  test("lista con cifras; editar valida nombre y guarda", async ({ page, entrarComo, api }) => {
    await entrarComo("admin", "/usuarios");
    await expect(page.getByText("Todos los usuarios").locator("..")).toContainText("5");
    await expect(page.getByRole("row", { name: /Ana Admin/ })).toContainText("Conectado ahora");
    await page.getByRole("button", { name: "Editar a Mia" }).click();
    const formulario = page.getByRole("dialog", { name: "Editar usuario" });
    await formulario.getByRole("textbox", { name: "Nombre", exact: true }).fill("");
    await formulario.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(page.getByText("El nombre y el apellido son obligatorios.").first()).toBeVisible();
    await formulario.getByRole("textbox", { name: "Nombre", exact: true }).fill("Mía");
    await formulario.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(aviso(page, "Usuario actualizado")).toBeVisible();
    expect(api.datos.usuarios.find((u) => u.email === "qa.miembro@agencianextmkt.com")?.nombre).toBe("Mía");
  });

  test("invitar: rechaza otro dominio, exige mensaje y envía", async ({ page, entrarComo, api }) => {
    await entrarComo("admin", "/usuarios");
    await page.getByRole("button", { name: "Invitar usuarios" }).click();
    const modal = page.getByRole("dialog", { name: /Invitar/ });
    const para = modal.locator('input[type="email"]');
    await para.fill("alguien@gmail.com");
    await para.press("Enter");
    await expect(modal.getByText(/agencianextmkt\.com/).first()).toBeVisible();
    await para.fill("diseno@agencianextmkt.com");
    await para.press("Enter");
    await modal.getByRole("button", { name: /Enviar/ }).click();
    await expect(modal.getByText("Escribe el mensaje que va a leer quien reciba la invitación.")).toBeVisible();
    await modal.getByPlaceholder("Bienvenida al equipo. Cualquier duda me escribes.").fill("¡Bienvenido!");
    await modal.getByRole("button", { name: /Enviar/ }).click();
    await expect(aviso(page, "Invitación enviada")).toBeVisible();
    expect(api.datos.invitaciones.some((i) => i.email === "diseno@agencianextmkt.com")).toBe(true);
  });

  test("cancelar una invitación pendiente", async ({ page, entrarComo, api }) => {
    await entrarComo("admin", "/usuarios");
    await page.getByRole("button", { name: "Cancelar la invitación a nuevo.talento@agencianextmkt.com" }).click();
    const confirmar = page.getByRole("dialog").filter({ hasText: /Cancelar|invitación/ }).last();
    await confirmar.getByRole("button", { name: /Sí|Cancelar invitación|Confirmar/ }).last().click();
    await expect(aviso(page, "Invitación cancelada")).toBeVisible();
    expect(api.datos.invitaciones.some((i) => i.id === "inv-1")).toBe(false);
  });

  test("solicitudes de eliminación: rechazar con comentario y aprobar", async ({ page, entrarComo, api }) => {
    await entrarComo("admin", "/usuarios");
    await page.getByRole("button", { name: "Rechazar la solicitud sobre Constructora del Norte" }).click();
    const modal = page.getByRole("dialog", { name: "Rechazar la solicitud" });
    await modal.getByRole("textbox").fill("Todavía tiene facturas abiertas");
    await modal.getByRole("button", { name: "Sí, rechazar" }).click();
    await expect(aviso(page, "Solicitud rechazada")).toBeVisible();
    expect(api.datos.solicitudes[0]).toMatchObject({ estado: "rechazada", comentarioRevision: "Todavía tiene facturas abiertas" });

    api.datos.solicitudes[0].estado = "pendiente_admin";
    await page.reload();
    await page.getByRole("button", { name: "Aprobar y eliminar Constructora del Norte" }).click();
    await page.getByRole("dialog").last().getByRole("button", { name: /Sí|Aprobar|eliminar/ }).last().click();
    await expect(aviso(page, "Solicitud aprobada, el registro se eliminó")).toBeVisible();
    expect(api.datos.clientes.some((c) => c.id === "cli-norte")).toBe(false);
  });
});

test.describe("Permisos por rol", () => {
  test("el menú solo muestra Usuarios y Configuración a administradores", async ({ page, entrarComo }) => {
    await entrarComo("miembro", "/inicio");
    await expect(page.getByRole("link", { name: "Clientes" }).first()).toBeVisible();
    await expect(page.locator('a[href="/usuarios"], a[href="/configuracion"]')).toHaveCount(0);
    await entrarComo("admin", "/inicio");
    await expect(page.locator('aside a[href="/usuarios"]')).toBeVisible();
    await expect(page.locator('aside a[href="/configuracion"]')).toBeVisible();
  });

  test("en el celular se lee el nombre completo de cada Project Manager", async ({ page, entrarComo }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await entrarComo("super_admin", "/project-managers");
    const nombre = page.locator("main").getByText("Mario Manager", { exact: true });
    await expect(nombre).toBeVisible();
    expect(await nombre.evaluate((e) => e.clientWidth > 60 && e.scrollWidth <= e.clientWidth)).toBe(true);
  });

  test("un miembro ve el aviso de solo administradores en Usuarios y Configuración", async ({ page, entrarComo }) => {
    await entrarComo("miembro", "/usuarios");
    await expect(page.getByText(/solo (para )?administradores/i).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Nuevo usuario" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Excel" })).toHaveCount(0);
    await page.goto("/configuracion");
    await expect(page.getByText(/administradores/i).first()).toBeVisible();
  });

  test("un miembro no ve Project Managers ajenos; un director ve solo los suyos", async ({ page, entrarComo }) => {
    await entrarComo("miembro", "/project-managers");
    await expect(page.getByText("No tienes proyectos a tu cargo todavía.")).toBeVisible();
    await page.context().clearCookies();
    await entrarComo("manager", "/project-managers");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mis proyectos");
    await page.locator("main").getByText("Mario Manager", { exact: true }).first().click();
    await expect(page.getByText("Lanzamiento Vitalis 2027").first()).toBeVisible();
    await expect(page.getByText("Feria Café Andino")).toHaveCount(0);
  });

  test("un admin no puede renombrar el rol de super admin; el super admin sí", async ({ page, entrarComo }) => {
    await entrarComo("admin", "/configuracion");
    const filaSuper = page.locator("div").filter({ hasText: /^Super adminsuper_admin/ }).first();
    await expect(page.getByText("super_admin", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Editar" })).toHaveCount(3);
    void filaSuper;
    await page.context().clearCookies();
    await entrarComo("super_admin", "/configuracion");
    await expect(page.getByRole("button", { name: "Editar" })).toHaveCount(4);
  });
});

test.describe("Eliminar un proyecto con director a cargo", () => {
  test("miembro pide, el director aprueba desde Mis proyectos y el admin decide", async ({ page, entrarComo, api }) => {
    await entrarComo("miembro", "/proyectos");
    await page.getByRole("button", { name: "Tabla" }).click();
    await page.getByRole("row", { name: /Lanzamiento Vitalis 2027/ }).getByRole("button", { name: /Solicitar eliminación/ }).click();
    const pedir = page.getByRole("alertdialog");
    await pedir.getByRole("textbox").fill("Se canceló el evento");
    await pedir.getByRole("button", { name: "Enviar solicitud" }).click();
    await expect(aviso(page, "Solicitud de eliminación enviada")).toBeVisible();
    expect(api.datos.solicitudes[0]).toMatchObject({ estado: "pendiente_gerente", entidadId: "proy-lanzamiento" });

    await page.context().clearCookies();
    await entrarComo("manager", "/project-managers");
    const seccion = page.getByRole("region", { name: "Solicitudes que esperan tu aprobación" });
    await expect(seccion).toContainText("Se canceló el evento");
    await seccion.getByRole("button", { name: "Aprobar la eliminación de Lanzamiento Vitalis 2027" }).click();
    await page.getByRole("button", { name: "Sí, aprobar" }).click();
    await expect(aviso(page, "Aprobada. Ahora la revisa un administrador.")).toBeVisible();
    await expect(seccion).toHaveCount(0);
    expect(api.datos.solicitudes[0].estado).toBe("pendiente_admin");

    await page.context().clearCookies();
    await entrarComo("admin", "/usuarios");
    await expect(page.getByRole("button", { name: "Aprobar y eliminar Lanzamiento Vitalis 2027" })).toBeVisible();
  });

  test("el director rechaza con comentario", async ({ page, entrarComo, api }) => {
    api.datos.solicitudes.unshift({
      ...api.datos.solicitudes[0], id: "sol-pm", tipoEntidad: "proyecto", entidadId: "proy-lanzamiento",
      entidadNombre: "Lanzamiento Vitalis 2027", estado: "pendiente_gerente", gerenteResponsableId: IDS.manager,
    });
    await entrarComo("manager", "/project-managers");
    await page.getByRole("button", { name: "Rechazar la eliminación de Lanzamiento Vitalis 2027" }).click();
    await page.getByRole("dialog", { name: "Rechazar la solicitud" }).getByRole("textbox").fill("Sigue en pie");
    await page.getByRole("button", { name: "Sí, rechazar" }).click();
    await expect(aviso(page, "Solicitud rechazada")).toBeVisible();
    expect(api.datos.solicitudes[0]).toMatchObject({ estado: "rechazada", comentarioRevision: "Sigue en pie" });
  });
});

test.describe("Project Managers (admin)", () => {
  test("resumen y detalle por pestañas", async ({ page, entrarComo }) => {
    await entrarComo("admin", "/project-managers");
    await page.locator("main").getByText("Mario Manager", { exact: true }).first().click();
    await expect(page.getByText("Lanzamiento Vitalis 2027").first()).toBeVisible();
    await page.getByRole("button", { name: "Proveedores" }).last().click();
    await expect(page.getByText("Sonido Total").first()).toBeVisible();
    await page.getByRole("button", { name: "Personas" }).click();
    await expect(page.getByText("Mia Miembro").first()).toBeVisible();
    await page.getByText("Sin Project Manager").first().click();
    await expect(page.getByText("Feria Café Andino").first()).toBeVisible();
  });
});

test.describe("Configuración (admin)", () => {
  test("catálogo: agregar, rechazar duplicado, renombrar y eliminar", async ({ page, entrarComo, api }) => {
    await entrarComo("admin", "/configuracion");
    await page.getByRole("button", { name: /^Servicios/ }).click();
    const nuevo = page.getByPlaceholder(/Nuevo servicio/);
    await nuevo.fill("Iluminación");
    await nuevo.press("Enter");
    await expect(aviso(page, "Agregado")).toBeVisible();
    await nuevo.fill("iluminación");
    await nuevo.press("Enter");
    await expect(aviso(page, "Ya existe un registro con ese nombre.")).toBeVisible();
    expect(api.datos.servicios.map((s) => s.nombre)).toEqual(["Montaje", "Iluminación"]);
    await nuevo.fill("");
    const fila = page.locator("div").filter({ has: page.getByText("Iluminación", { exact: true }) }).last();
    await fila.getByRole("button", { name: "Eliminar" }).click();
    await page.getByRole("dialog").last().getByRole("button", { name: "Eliminar" }).click();
    await expect.poll(() => api.datos.servicios.map((s) => s.nombre)).toEqual(["Montaje"]);
  });

  test("un estado de proyecto en uso no se puede eliminar y se explica", async ({ page, entrarComo }) => {
    await entrarComo("admin", "/configuracion");
    await page.getByRole("button", { name: /^Fases y estados de proyecto/ }).click();
    const fila = page.locator("div").filter({ has: page.getByText("Planeación interna", { exact: true }) }).last();
    await fila.getByRole("button", { name: "Eliminar" }).click();
    await expect(page.getByRole("dialog").last()).toContainText("no se podrá eliminar");
    await page.getByRole("dialog").last().getByRole("button", { name: "Eliminar" }).click();
    await expect(aviso(page, /hay registros que lo están usando/)).toBeVisible();
  });

  test("estados de proyecto: agregar en una fase intermedia y moverlo conserva el orden", async ({ page, entrarComo, api }) => {
    await entrarComo("admin", "/configuracion");
    await page.getByRole("button", { name: /^Fases y estados de proyecto/ }).click();
    const nuevo = page.getByPlaceholder("Nuevo estado en Con decisión del cliente…");
    await nuevo.fill("Aprobado");
    await nuevo.press("Enter");
    await expect(aviso(page, "Estado agregado")).toBeVisible();
    const orden = () => [...api.datos.estadosProyecto].sort((a, b) => Number(a.orden) - Number(b.orden)).map((e) => e.nombre);
    expect(orden()).toEqual(["Planeación interna", "Propuesta enviada", "En curso", "Aprobado", "Facturado", "Cerrado"]);
    const fila = page.locator("div").filter({ has: page.getByText("Aprobado", { exact: true }) }).filter({ has: page.getByRole("button", { name: "Subir" }) }).last();
    await fila.getByRole("button", { name: "Subir" }).click();
    await expect.poll(orden).toEqual(["Planeación interna", "Propuesta enviada", "Aprobado", "En curso", "Facturado", "Cerrado"]);
    await expect.poll(() => new Set(api.datos.estadosProyecto.map((e) => e.orden)).size).toBe(6);
  });

  test("cada sección de Configuración abre sin errores", async ({ page, entrarComo }) => {
    await entrarComo("super_admin", "/configuracion");
    for (const seccion of ["Roles", "Usuarios", "Dominios de correo", "Ubicaciones", "Categorías de proveedor", "Servicios", "Estados de proveedor", "Fases y estados de proyecto", "Etapas de proceso comercial", "Tipos de proyecto", "Prioridades", "Sedes de Next", "Estados de la propuesta", "Áreas de seguimiento"]) {
      await page.getByRole("button", { name: new RegExp(`^${seccion}`) }).first().click();
      await expect(page.getByRole("heading", { name: seccion }).or(page.getByText(seccion).nth(1))).toBeVisible();
    }
  });
});

test.describe("Cuando el servidor falla", () => {
  test("Usuarios lo dice en vez de mostrar el equipo vacío, y Reintentar lo carga", async ({ page, entrarComo }) => {
    await entrarComo("admin", "/clientes");
    await page.route(/\/api\/usuarios$/, (r) => r.fulfill({ status: 500, json: { statusCode: 500, message: "Ocurrió un error interno" } }));
    await page.locator('aside a[href="/usuarios"]').click();
    await expect(page.getByText("No se pudo cargar el equipo.", { exact: true })).toBeVisible();
    await expect(page.getByText(/Todavía no hay nadie/)).toHaveCount(0);
    await page.unroute(/\/api\/usuarios$/);
    await page.getByRole("button", { name: "Reintentar" }).click();
    await expect(page.getByRole("row", { name: /Ana Admin/ })).toBeVisible();
  });

  test("Configuración avisa que las listas no cargaron, y Reintentar quita el aviso", async ({ page, entrarComo }) => {
    await page.route(/\/api\/.*servicios/, (r) => r.fulfill({ status: 500, json: { statusCode: 500, message: "Ocurrió un error interno" } }));
    await entrarComo("admin", "/configuracion");
    const alerta = page.locator("main").getByRole("alert").filter({ hasText: "No se pudieron cargar las listas" });
    await expect(alerta).toBeVisible();
    await page.unroute(/\/api\/.*servicios/);
    await alerta.getByRole("button", { name: "Reintentar" }).click();
    await expect(alerta).toHaveCount(0);
  });

  test("Archivos y links dice que no cargaron en vez de parecer vacío, y Reintentar los trae", async ({ page, entrarComo }) => {
    await entrarComo("admin", "/clientes");
    await page.route(/\/api\/clientes\/[^/]+\/adjuntos$/, (r) => r.fulfill({ status: 500, json: { statusCode: 500, message: "Ocurrió un error interno" } }));
    await page.getByRole("button", { name: "Editar Café Andino", exact: true }).click();
    const formulario = page.getByRole("dialog", { name: "Editar cliente" });
    await expect(formulario.getByText("No se pudieron cargar los archivos.")).toBeVisible();
    await expect(formulario.getByText("Sin archivos ni links aún")).toHaveCount(0);
    await page.unroute(/\/api\/clientes\/[^/]+\/adjuntos$/);
    await formulario.getByRole("button", { name: "Reintentar" }).click();
    await expect(formulario.getByText("No se pudieron cargar los archivos.")).toHaveCount(0);
  });
});
