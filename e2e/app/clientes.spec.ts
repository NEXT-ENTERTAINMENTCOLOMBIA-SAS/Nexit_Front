import { test, expect, elegir, aviso } from "../support/fixtures";

test.describe("Clientes", () => {
  test("muestra las cifras y cambia entre tarjetas y tabla", async ({ page, entrarComo }) => {
    await entrarComo("miembro", "/clientes");
    await expect(page.getByText("Total de clientes").locator("..")).toContainText("3");
    await page.getByRole("button", { name: "Tabla" }).click();
    await expect(page.getByRole("table")).toContainText("Grupo Vitalis");
    await expect(page.getByRole("table")).toContainText("Café Andino");
    await page.getByRole("button", { name: "Tarjetas" }).click();
    await expect(page.getByRole("table")).toHaveCount(0);
  });

  test("filtra por estado y muestra el vacío cuando nada coincide", async ({ page, entrarComo }) => {
    await entrarComo("miembro", "/clientes");
    await elegir(page, "Cualquier estado", "Prospecto");
    await expect(page.getByText("Café Andino")).toBeVisible();
    await expect(page.getByText("Grupo Vitalis")).toHaveCount(0);
    await page.getByRole("combobox", { name: "Buscar en la vista actual" }).fill("zzz no existe");
    await expect(page.getByText("No se encontraron clientes con estos filtros.")).toBeVisible();
  });

  test("busca desde la barra superior", async ({ page, entrarComo }) => {
    await entrarComo("miembro", "/clientes");
    await page.getByRole("combobox", { name: "Buscar en la vista actual" }).fill("andino");
    await expect(page.getByText("Café Andino").first()).toBeVisible();
    await expect(page.getByText("Constructora del Norte")).toHaveCount(0);
  });

  test("abre el detalle con contacto, ubicación e historial", async ({ page, entrarComo }) => {
    await entrarComo("miembro", "/clientes");
    await page.getByText("Grupo Vitalis").first().click();
    const detalle = page.getByRole("dialog");
    await expect(detalle).toContainText("Laura Gómez");
    await expect(detalle).toContainText("Medellín");
    await expect(detalle).toContainText("Historial de cambios");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("crear: pide el nombre y luego lo guarda", async ({ page, entrarComo, api }) => {
    await entrarComo("miembro", "/clientes");
    await page.getByRole("button", { name: "Nuevo cliente" }).last().click();
    await page.getByRole("button", { name: "Registrar cliente" }).click();
    await expect(page.getByText(/nombre/i).filter({ hasText: /obligatorio|requerido/i }).first()).toBeVisible();
    await page.getByPlaceholder("Ej. Grupo Vitalis").fill("Estudio Nube");
    await page.getByPlaceholder("Consumo masivo, tecnología, finanzas…").fill("Tecnología");
    await page.getByRole("button", { name: "Registrar cliente" }).click();
    await expect(aviso(page, "Cliente agregado")).toBeVisible();
    expect(api.datos.clientes.some((c) => c.nombre === "Estudio Nube" && c.sector === "Tecnología")).toBe(true);
  });

  test("un teléfono o correo escrito sin pulsar Agregar no se pierde al guardar", async ({ page, entrarComo, api }) => {
    await entrarComo("miembro", "/clientes");
    await page.getByRole("button", { name: "Nuevo cliente" }).last().click();
    await page.getByPlaceholder("Ej. Grupo Vitalis").fill("Estudio Nube");
    await page.getByPlaceholder("+57 300 000 0000").fill("3109998877");
    await page.getByPlaceholder("contacto@empresa.com").fill("hola@nube.example.com");
    await page.getByRole("button", { name: "Registrar cliente" }).click();
    await expect(aviso(page, "Cliente agregado")).toBeVisible();
    expect(api.datos.clientes.find((c) => c.nombre === "Estudio Nube")).toMatchObject({
      telefonos: [{ telefono: "3109998877" }],
      emails: [{ email: "hola@nube.example.com" }],
    });
  });

  test("el valor anterior escrito a mano se muestra como texto normal", async ({ page, entrarComo, api }) => {
    Object.assign(api.datos.clientes.find((c) => c.id === "cli-andino")!, { valorReferencia: "Unos 5 millones", valorReferenciaMonto: null });
    await entrarComo("miembro", "/clientes");
    await page.getByRole("button", { name: "Tabla" }).click();
    await page.getByRole("row", { name: /Café Andino/ }).getByRole("button", { name: /Editar/ }).first().click();
    const formulario = page.getByRole("dialog").filter({ hasText: "Editar cliente" }).last();
    await expect(formulario.getByText("Valor anterior escrito a mano: “Unos 5 millones”. Escríbelo aquí como número.")).toBeVisible();
    await expect(formulario).not.toContainText("${");
  });

  test("crear con un nombre que ya existe muestra el motivo", async ({ page, entrarComo }) => {
    await entrarComo("miembro", "/clientes");
    await page.getByRole("button", { name: "Nuevo cliente" }).last().click();
    await page.getByPlaceholder("Ej. Grupo Vitalis").fill("grupo vitalis");
    await page.getByRole("button", { name: "Registrar cliente" }).click();
    await expect(page.getByText("Ya existe un cliente con ese nombre.").first()).toBeVisible();
    // El motivo sigue a la vista cuando el aviso flotante ya se fue, y se quita al corregir.
    const motivo = page.getByText(/^No se guardó:/);
    await expect(motivo).toBeVisible();
    await page.getByPlaceholder("Ej. Grupo Vitalis").fill("Grupo Vitalis Norte");
    await expect(motivo).toHaveCount(0);
  });

  test("doble clic en Registrar guarda una sola vez", async ({ page, entrarComo, api }) => {
    await entrarComo("miembro", "/clientes");
    await page.getByRole("button", { name: "Nuevo cliente" }).last().click();
    await page.getByPlaceholder("Ej. Grupo Vitalis").fill("Doble Clic SAS");
    await page.getByRole("button", { name: "Registrar cliente" }).dblclick();
    await expect(aviso(page, "Cliente agregado")).toBeVisible();
    expect(api.llamadas.filter((l) => l.metodo === "POST" && l.ruta === "/api/clientes")).toHaveLength(1);
  });

  test("editar y guardar manda la versión y actualiza la lista", async ({ page, entrarComo, api }) => {
    await entrarComo("miembro", "/clientes");
    await page.getByText("Café Andino").first().click();
    await page.getByRole("button", { name: "Editar cliente" }).click();
    await page.getByPlaceholder("Ej. Grupo Vitalis").fill("Café Andino SAS");
    await page.getByRole("button", { name: /Guardar/ }).last().click();
    await expect(aviso(page, "Cliente actualizado")).toBeVisible();
    const put = api.llamadas.find((l) => l.metodo === "PUT" && l.ruta === "/api/clientes/cli-andino");
    expect(put?.cuerpo).toMatchObject({ version: 1, nombre: "Café Andino SAS" });
    await expect(page.getByText("Café Andino SAS").first()).toBeVisible();
  });

  test("si otra persona guardó antes, avisa y deja elegir", async ({ page, entrarComo, api }) => {
    await entrarComo("miembro", "/clientes");
    await page.getByText("Café Andino").first().click();
    await page.getByRole("button", { name: "Editar cliente" }).click();
    api.editarPorOtraPersona("clientes", "cli-andino", { sector: "Bebidas" });
    await page.getByPlaceholder("Ej. Grupo Vitalis").fill("Café Andino Editado");
    await page.getByRole("button", { name: /Guardar/ }).last().click();
    await expect(page.getByText("Alguien más editó este registro")).toBeVisible();
    await page.getByRole("button", { name: "Guardar mis cambios" }).click();
    await expect(aviso(page, "Cliente actualizado")).toBeVisible();
    expect(api.datos.clientes.find((c) => c.id === "cli-andino")?.nombre).toBe("Café Andino Editado");
  });

  test("notas internas: escribir y verla en la lista", async ({ page, entrarComo, api }) => {
    await entrarComo("miembro", "/clientes");
    await page.getByText("Grupo Vitalis").first().click();
    const detalle = page.getByRole("dialog");
    await detalle.getByRole("textbox", { name: "Nueva nota interna" }).fill("Prefieren reuniones los martes");
    await detalle.getByRole("button", { name: "Agregar nota" }).click();
    await expect(detalle.getByText("Prefieren reuniones los martes")).toBeVisible();
    expect(api.datos.notas).toHaveLength(1);
  });

  test("links: completa https:// y un miembro no puede borrarlo", async ({ page, entrarComo, api }) => {
    await entrarComo("miembro", "/clientes");
    await page.getByText("Grupo Vitalis").first().click();
    const detalle = page.getByRole("dialog");
    await detalle.getByPlaceholder("Nombre del link").fill("Brief");
    await detalle.getByPlaceholder("https://…").fill("drive.google.com/brief");
    await detalle.getByPlaceholder("https://…").press("Enter");
    await expect(detalle.getByText("Brief").first()).toBeVisible();
    expect(api.datos.adjuntos[0]?.url).toBe("https://drive.google.com/brief");
    // Un miembro no ve el botón de borrar un link ya guardado (el back se lo niega).
    await expect(detalle.getByRole("button", { name: "Eliminar", exact: true })).toHaveCount(0);
  });

  test("un miembro pide eliminar en vez de eliminar", async ({ page, entrarComo, api }) => {
    await entrarComo("miembro", "/clientes");
    await page.getByRole("button", { name: "Tabla" }).click();
    await page.getByRole("row", { name: /Café Andino/ }).getByRole("button", { name: "Solicitar eliminación" }).click();
    const confirmar = page.getByRole("alertdialog");
    await confirmar.getByRole("button", { name: "Enviar solicitud" }).click();
    await expect(confirmar.getByText("Escribe por qué se debe eliminar.")).toBeVisible();
    await confirmar.getByRole("textbox").fill("Cliente duplicado");
    await confirmar.getByRole("button", { name: "Enviar solicitud" }).click();
    await expect(aviso(page, "Solicitud de eliminación enviada")).toBeVisible();
    expect(api.datos.solicitudes[0]).toMatchObject({ entidadId: "cli-andino", motivo: "Cliente duplicado" });
  });

  test("Escape cierra el aviso de eliminar sin cerrar lo de abajo", async ({ page, entrarComo }) => {
    await entrarComo("super_admin", "/clientes");
    await page.getByRole("button", { name: "Tabla" }).click();
    await page.getByRole("row", { name: /Café Andino/ }).getByRole("button", { name: "Eliminar este registro" }).click();
    await expect(page.getByRole("alertdialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
    await expect(page.getByRole("table")).toBeVisible();
  });

  test("el super admin elimina; un cliente con proyectos ofrece marcarlo Pausado", async ({ page, entrarComo, api }) => {
    await entrarComo("super_admin", "/clientes");
    await page.getByRole("button", { name: "Tabla" }).click();
    await page.getByRole("row", { name: /Grupo Vitalis/ }).getByRole("button", { name: "Eliminar este registro" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Eliminar" }).click();
    await expect(page.getByText("Este cliente no se puede eliminar")).toBeVisible();
    await page.getByRole("button", { name: "Marcar como Pausado" }).click();
    await expect(aviso(page, "quedó como Pausado")).toBeVisible();
    expect(api.datos.clientes.find((c) => c.id === "cli-vitalis")?.estado).toBe("Inactivo");

    await page.getByRole("row", { name: /Constructora del Norte/ }).getByRole("button", { name: "Eliminar este registro" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Eliminar" }).click();
    await expect(aviso(page, "Cliente eliminado")).toBeVisible();
    expect(api.datos.clientes.some((c) => c.id === "cli-norte")).toBe(false);
  });

  test("exportar a Excel descarga un archivo", async ({ page, entrarComo }) => {
    await entrarComo("miembro", "/clientes");
    await page.getByRole("button", { name: /Excel/ }).click();
    const descarga = page.waitForEvent("download");
    await page.getByRole("menuitem", { name: /Exportar/ }).click();
    expect((await descarga).suggestedFilename()).toMatch(/\.xlsx$/);
  });
  test("cambia el estado desde la tarjeta sin abrirla; «Inactivo» se ve como «Pausado»", async ({ page, entrarComo, api }) => {
    await entrarComo("miembro", "/clientes");
    await expect(page.getByRole("button", { name: "Estado: Pausado. Cambiar", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Estado: Prospecto. Cambiar", exact: true }).click();
    await expect(page.locator("[data-menu-rapido]")).toContainText("Cambiar estado");
    await page.keyboard.press("1");
    await expect(aviso(page, "«Café Andino» quedó como Activo")).toBeVisible();
    expect(api.datos.clientes.find((c) => c.id === "cli-andino")?.estado).toBe("Activo");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.getByRole("button", { name: /Deshacer/ }).click();
    await expect.poll(() => api.datos.clientes.find((c) => c.id === "cli-andino")?.estado).toBe("Prospecto");
  });

  test("tabla: varios seleccionados a Pausado, cifra de Activos como filtro y + Contacto", async ({ page, entrarComo, api }) => {
    await entrarComo("miembro", "/clientes");
    await page.getByRole("button", { name: /Ver solo los clientes activos/ }).click();
    await expect(page.getByText("Grupo Vitalis").first()).toBeVisible();
    await expect(page.getByText("Café Andino")).toHaveCount(0);
    await page.getByRole("button", { name: /Ver solo los clientes activos/ }).click();
    await expect(page.getByText("Café Andino").first()).toBeVisible();

    await page.getByRole("button", { name: "Tabla" }).click();
    await page.getByRole("checkbox", { name: /Grupo Vitalis/ }).check();
    await page.getByRole("checkbox", { name: /Café Andino/ }).check();
    const barra = page.getByRole("toolbar", { name: "2 seleccionados" });
    await barra.getByRole("button", { name: "Estado" }).click();
    await page.locator("[data-menu-rapido]").getByRole("button", { name: "Pausado" }).click();
    await expect(aviso(page, "2 clientes quedaron como Pausado")).toBeVisible();
    expect(api.datos.clientes.filter((c) => c.estado === "Inactivo").map((c) => c.id).sort()).toEqual(["cli-andino", "cli-norte", "cli-vitalis"]);

    await page.getByRole("button", { name: "Agregar contacto a «Café Andino»" }).click();
    await expect(page.getByRole("dialog").filter({ hasText: "Editar cliente" }).last()).toBeVisible();
  });

  test("con teclado la ficha se abre desde el nombre de la tarjeta", async ({ page, entrarComo }) => {
    await entrarComo("super_admin");
    await page.getByRole("button", { name: "Grupo Vitalis", exact: true }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog", { name: "Cliente: Grupo Vitalis" })).toBeVisible();
  });
});
