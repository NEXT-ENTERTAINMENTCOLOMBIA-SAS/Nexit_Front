import type { Page, Route } from "@playwright/test";

/**
 * Backend simulado para las pruebas de extremo a extremo. Imita las respuestas reales de Nexit_Back
 * (mismas formas, grabadas de la API de verdad) con una base de datos en memoria, nueva en cada
 * prueba, para que las pruebas puedan crear, editar y borrar sin depender de un servidor ni de
 * datos reales. Reglas del back que se imitan porque la interfaz depende de ellas:
 *  - `version` en clientes, proveedores y proyectos: si no coincide responde 409 conflicto_edicion.
 *  - Borrar clientes/proveedores/proyectos solo lo puede un super admin (403 sin cuerpo al resto).
 *  - Borrar archivos y links, Usuarios y la lista de usuarios: solo admin y super admin.
 *  - Nombre duplicado: 400 con `errors` (formato de validación de ASP.NET).
 *  - Cliente con proyectos: 409 al eliminarlo.
 * Lo que la app llame y este archivo no conozca queda anotado en `noSimulado` y la prueba falla.
 */

export type RolQa = "super_admin" | "admin" | "manager" | "miembro" | "inactivo" | "nuevo";

export const IDS = {
  super_admin: "11111111-1111-1111-1111-111111111111",
  admin: "22222222-2222-2222-2222-222222222222",
  manager: "33333333-3333-3333-3333-333333333333",
  miembro: "44444444-4444-4444-4444-444444444444",
  inactivo: "55555555-5555-5555-5555-555555555555",
  nuevo: "66666666-6666-6666-6666-666666666666",
} as const;

type Fila = Record<string, unknown> & { id: string };

const AHORA = "2026-12-10T15:00:00Z";
let contador = 0;
const nuevoId = () => `00000000-0000-4000-8000-${String(++contador).padStart(12, "0")}`;

function usuario(id: string, nombre: string, apellido: string, email: string, rol: string, activo = true): Fila {
  return {
    id, nombre, apellido, email, rol, activo,
    iniciales: (nombre[0] + apellido[0]).toUpperCase(),
    fechaDesactivacion: activo ? null : AHORA, createdAt: AHORA, updatedAt: AHORA,
  };
}

export function crearDatos() {
  const pais = { id: "pais-co", nombre: "Colombia", etiquetaRegion: "Departamento" };
  const region = { id: "reg-ant", paisId: pais.id, nombre: "Antioquia" };
  const ciudad = { id: "ciu-med", regionId: region.id, nombre: "Medellín" };
  const estadosProyecto = [
    { id: "est-plan", nombre: "Planeación interna", fase: 1, orden: 1 },
    { id: "est-prop", nombre: "Propuesta enviada", fase: 2, orden: 2 },
    { id: "est-curso", nombre: "En curso", fase: 2, orden: 3 },
    { id: "est-fact", nombre: "Facturado", fase: 3, orden: 4 },
    { id: "est-cerr", nombre: "Cerrado", fase: 3, orden: 5 },
  ];
  const clientes: Fila[] = [
    {
      id: "cli-vitalis", nombre: "Grupo Vitalis", sector: "Salud", paisId: pais.id, regionId: region.id, ciudadId: ciudad.id,
      estado: "Activo", etapaId: null, ciudad: "Medellín", direccion: "Calle 10 # 43-12", web: "https://vitalis.example.com",
      contacto: "Laura Gómez", cargoContacto: "Gerente de mercadeo", valorReferencia: null, valorReferenciaMonto: 25000000,
      moneda: "COP", notas: null, telefonos: [{ telefono: "3001234567", etiqueta: "Celular" }], emails: [{ email: "laura@vitalis.example.com", etiqueta: null }],
    },
    {
      id: "cli-andino", nombre: "Café Andino", sector: "Alimentos", paisId: pais.id, regionId: null, ciudadId: null,
      estado: "Prospecto", etapaId: null, ciudad: null, direccion: null, web: null, contacto: null, cargoContacto: null,
      valorReferencia: null, valorReferenciaMonto: null, moneda: "COP", notas: null, telefonos: [], emails: [],
    },
    {
      id: "cli-norte", nombre: "Constructora del Norte", sector: "Construcción", paisId: null, regionId: null, ciudadId: null,
      estado: "Inactivo", etapaId: null, ciudad: null, direccion: null, web: null, contacto: "Pedro Ruiz", cargoContacto: null,
      valorReferencia: null, valorReferenciaMonto: null, moneda: "USD", notas: null, telefonos: [], emails: [],
    },
  ].map((c) => ({ ...c, version: 1, createdAt: AHORA, updatedAt: AHORA }));
  const proveedores: Fila[] = [
    {
      id: "prov-sonido", nombre: "Sonido Total", paisId: pais.id, regionId: region.id, ciudadId: ciudad.id, categoriaId: "cat-sonido",
      estado: "Activo", contacto: "Andrés Mora", cargoContacto: null, web: null, direccion: null, aforo: null, costoReferencia: null,
      costoReferenciaValor: 3500000, moneda: "COP", score: 4, presupuesto: null, cobertura: "Nacional", notas: null,
      telefonos: [{ telefono: "6045551234", etiqueta: null }], emails: [], servicioIds: ["serv-montaje"], colaboradores: [],
    },
    {
      id: "prov-catering", nombre: "Catering La Mesa", paisId: pais.id, regionId: null, ciudadId: null, categoriaId: "cat-catering",
      estado: "Activo", contacto: null, cargoContacto: null, web: null, direccion: null, aforo: 300, costoReferencia: null,
      costoReferenciaValor: null, moneda: "COP", score: 3, presupuesto: null, cobertura: null, notas: null,
      telefonos: [], emails: [], servicioIds: [], colaboradores: [],
    },
  ].map((p) => ({ ...p, version: 1, createdAt: AHORA, updatedAt: AHORA }));
  const proyectos: Fila[] = [
    {
      id: "proy-lanzamiento", nombre: "Lanzamiento Vitalis 2027", clienteId: "cli-vitalis", contactoProyecto: "Laura Gómez",
      tipoProyecto: "Corporativo", prioridad: "Alta", ciudad: "Medellín", sedeNext: "Bogotá", fechaSolicitud: "2026-12-01T00:00:00Z",
      fechaEvento: "2027-02-15T00:00:00Z", estadoId: "est-prop", porcentajeAvance: 40, propuestaEstado: "Enviada",
      numeroFactura: null, pagado: false, fechaPago: null, notas: null, valor: 48000000, moneda: "COP",
      gerenteId: IDS.manager, equipo: [{ nombre: "Mia Miembro", cargo: "Productora" }], proveedorIds: ["prov-sonido"],
    },
    {
      id: "proy-feria", nombre: "Feria Café Andino", clienteId: "cli-andino", contactoProyecto: null, tipoProyecto: null,
      prioridad: null, ciudad: null, sedeNext: null, fechaSolicitud: null, fechaEvento: null, estadoId: "est-plan",
      porcentajeAvance: 0, propuestaEstado: "No enviada", numeroFactura: null, pagado: false, fechaPago: null, notas: null,
      valor: null, moneda: "COP", gerenteId: null, equipo: [], proveedorIds: [],
    },
  ].map((p) => ({ ...p, version: 1, createdAt: AHORA, updatedAt: AHORA }));

  return {
    paises: [pais], regiones: [region], ciudades: [ciudad],
    categoriasProveedor: [{ id: "cat-sonido", nombre: "Sonido" }, { id: "cat-catering", nombre: "Catering" }] as Fila[],
    servicios: [{ id: "serv-montaje", nombre: "Montaje" }] as Fila[],
    estadosProveedor: [] as Fila[],
    estadosProyecto: estadosProyecto as Fila[],
    fasesProyecto: [
      { fase: 1, nombre: "Planeación interna" },
      { fase: 2, nombre: "Con decisión del cliente" },
      { fase: 3, nombre: "Cierre y facturación" },
    ],
    etapasCliente: [{ id: "eta-contacto", nombre: "Primer contacto", orden: 1 }] as Fila[],
    roles: [
      { rol: "super_admin", etiqueta: "Super admin", descripcion: "Manda en todo." },
      { rol: "admin", etiqueta: "Admin", descripcion: "Administra el sistema, invita y edita usuarios." },
      { rol: "manager", etiqueta: "Director", descripcion: "Director de sus proyectos." },
      { rol: "miembro", etiqueta: "Miembro", descripcion: "Trabaja en el sistema; para eliminar algo lo solicita." },
    ],
    opciones: {
      "tipo-proyecto": [{ id: "op-corp", valor: "Corporativo", orden: 1, protegido: false }, { id: "op-social", valor: "Evento social", orden: 2, protegido: false }],
      prioridad: [{ id: "op-alta", valor: "Alta", orden: 1, protegido: true }, { id: "op-media", valor: "Media", orden: 2, protegido: true }, { id: "op-baja", valor: "Baja", orden: 3, protegido: false }],
      "sede-next": [{ id: "op-bog", valor: "Bogotá", orden: 1, protegido: false }],
      "estado-propuesta": [{ id: "op-ne", valor: "No enviada", orden: 1, protegido: true }, { id: "op-env", valor: "Enviada", orden: 2, protegido: false }],
      "area-seguimiento": [{ id: "op-gen", valor: "General", orden: 1, protegido: true }],
    } as Record<string, Fila[]>,
    dominios: [{ id: "dom-1", dominio: "agencianextmkt.com" }] as Fila[],
    usuarios: [
      usuario(IDS.super_admin, "Sara", "Super", "qa.super@agencianextmkt.com", "super_admin"),
      usuario(IDS.admin, "Ana", "Admin", "qa.admin@agencianextmkt.com", "admin"),
      usuario(IDS.manager, "Mario", "Manager", "qa.manager@agencianextmkt.com", "manager"),
      usuario(IDS.miembro, "Mia", "Miembro", "qa.miembro@agencianextmkt.com", "miembro"),
      usuario(IDS.inactivo, "Iván", "Inactivo", "qa.inactivo@agencianextmkt.com", "miembro", false),
    ],
    clientes, proveedores, proyectos,
    notas: [] as Fila[],
    adjuntos: [] as Fila[],
    seguimiento: [] as Fila[],
    colaboradores: new Set<string>(),
    notificaciones: [
      {
        id: "not-1", tipo: "solicitud_eliminacion_creada", titulo: "Nueva solicitud de eliminación",
        mensaje: "Mia Miembro pidió eliminar el cliente Constructora del Norte.", tipoEntidad: "cliente",
        entidadId: "cli-norte", solicitudId: "sol-1", leida: false, fechaCreacion: AHORA, fechaLeida: null,
      },
    ] as Fila[],
    invitaciones: [
      { id: "inv-nuevo", email: "qa.nuevo@agencianextmkt.com", rol: "miembro", mensaje: "¡Bienvenida al equipo!", estado: "Pendiente", invitadoPorNombre: "Sara Super", createdAt: AHORA, fechaRespuesta: null },
      { id: "inv-1", email: "nuevo.talento@agencianextmkt.com", rol: "miembro", mensaje: null, estado: "Pendiente", invitadoPorNombre: "Sara Super", createdAt: AHORA, fechaRespuesta: null },
    ] as Fila[],
    solicitudes: [
      {
        id: "sol-1", tipoEntidad: "cliente", entidadId: "cli-norte", entidadNombre: "Constructora del Norte",
        solicitadoPorId: IDS.miembro, motivo: "Ya no trabajamos con ellos", estado: "pendiente_admin", gerenteResponsableId: null,
        aprobadoPorGerenteId: null, aprobadoPorGerenteEn: null, revisadoPorId: null, revisadoEn: null,
        comentarioRevision: null, createdAt: AHORA,
      },
    ] as Fila[],
  };
}

export type Datos = ReturnType<typeof crearDatos>;

function rolDeToken(auth: string | undefined): RolQa | undefined {
  try {
    const sub = JSON.parse(Buffer.from((auth ?? "").replace(/^Bearer /, "").split(".")[1], "base64url").toString()).sub;
    return (Object.keys(IDS) as RolQa[]).find((k) => IDS[k] === sub);
  } catch {
    return undefined;
  }
}

export interface FakeApi {
  datos: Datos;
  /** Llamadas que la app hizo y el simulador no conoce: si hay alguna, la prueba debe fallar. */
  noSimulado: string[];
  /** Llamadas hechas, para comprobar qué mandó la app. */
  llamadas: { metodo: string; ruta: string; cuerpo: unknown }[];
  /** Simula que otra persona guardó el registro mientras tanto (para probar el aviso de conflicto). */
  editarPorOtraPersona: (coleccion: "clientes" | "proveedores" | "proyectos", id: string, cambios: Record<string, unknown>) => void;
}

export async function simularBackend(page: Page): Promise<FakeApi> {
  const datos = crearDatos();
  const api: FakeApi = {
    datos,
    noSimulado: [],
    llamadas: [],
    editarPorOtraPersona(coleccion, id, cambios) {
      const fila = datos[coleccion].find((f) => f.id === id)!;
      Object.assign(fila, cambios, { version: Number(fila.version) + 1, updatedAt: new Date().toISOString() });
    },
  };

  await page.route(
    (url) => url.pathname.startsWith("/api/") && url.port !== "4300",
    async (route) => {
      try {
        await responder(route, datos, api);
      } catch (err) {
        api.noSimulado.push(`ERROR ${route.request().method()} ${route.request().url()}: ${String(err)}`);
        await route.fulfill({ status: 500, json: { statusCode: 500, message: "Error del simulador" } });
      }
    },
  );
  return api;
}

/** Mismos valores que ck_proveedores_presupuesto y ck_proveedores_cobertura en Nexit_Back: con otro texto la base rechaza el guardado. */
const PRESUPUESTOS_BD = ["$ Bajo (<20k)", "$$ Medio (20k–100k)", "$$$ Alto (100k–500k)", "$$$$ Premium (>500k)"];
const COBERTURAS_BD = ["Solo ciudad", "Regional", "Nacional", "Internacional"];
const chocaConLaBase = (c: Record<string, unknown>) =>
  (c.presupuesto != null && !PRESUPUESTOS_BD.includes(String(c.presupuesto))) || (c.cobertura != null && !COBERTURAS_BD.includes(String(c.cobertura)));

const ok = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
const vacio = (route: Route, status = 204) => route.fulfill({ status, body: "" });
const negocio = (route: Route, status: number, message: string, codigo?: string) =>
  ok(route, { statusCode: status, message, traceId: "e2e", timestamp: AHORA, ...(codigo ? { codigo } : {}) }, status);

async function responder(route: Route, d: Datos, api: FakeApi) {
  const req = route.request();
  const metodo = req.method();
  if (metodo === "OPTIONS") return vacio(route);
  const url = new URL(req.url());
  const ruta = url.pathname.replace(/\/+$/, "");
  const partes = ruta.split("/").slice(2); // sin "" y "api"
  const cuerpo = (() => {
    try {
      return (req.postDataJSON() as Record<string, unknown> | null) ?? {};
    } catch {
      return {} as Record<string, unknown>;
    }
  })();
  api.llamadas.push({ metodo, ruta: ruta + url.search, cuerpo });

  const rol = rolDeToken(req.headers()["authorization"]);
  const yo = rol ? d.usuarios.find((u) => u.id === IDS[rol]) : undefined;
  const esAdmin = rol === "admin" || rol === "super_admin";
  const [r0, r1, r2, r3] = partes;

  // ---------- Sin sesión ----------
  if (r0 === "auth" && r1 === "estado-cuenta") {
    const email = (url.searchParams.get("email") ?? "").toLowerCase();
    return ok(route, { tieneContrasena: d.usuarios.some((u) => u.email === email) });
  }
  if (!rol) return negocio(route, 401, "Tu sesión venció. Vuelve a iniciar sesión.");
  if (r0 === "auth" && r1 === "confirmar-contrasena") return vacio(route);

  // ---------- Usuarios ----------
  if (r0 === "usuarios") {
    if (r1 === "me") return yo ? ok(route, yo) : negocio(route, 404, "No tienes perfil todavía.");
    if (r1 === "equipo") return ok(route, d.usuarios.filter((u) => u.activo).map(({ id, nombre, apellido, rol: r }) => ({ id, nombre, apellido, rol: r })));
    if (r1 === "registrar" && metodo === "POST") {
      const nuevo = usuario(IDS[rol], String(cuerpo.nombre), String(cuerpo.apellido), `qa.${rol}@agencianextmkt.com`, "miembro");
      d.usuarios.push(nuevo);
      return ok(route, nuevo);
    }
    if (!esAdmin && metodo !== "GET") return vacio(route, 403);
    if (r1 === "exportar") return archivo(route, esAdmin);
    if (!r1 && metodo === "GET") return esAdmin ? ok(route, d.usuarios) : vacio(route, 403);
    if (!r1 && metodo === "POST") {
      const email = String(cuerpo.email ?? "").toLowerCase();
      if (!email.endsWith("@agencianextmkt.com")) return negocio(route, 400, "Solo se permiten correos del dominio @agencianextmkt.com.");
      const nuevo = usuario(nuevoId(), String(cuerpo.nombre), String(cuerpo.apellido), email, String(cuerpo.rol ?? "miembro"));
      d.usuarios.push(nuevo);
      return ok(route, nuevo, 201);
    }
    const u = d.usuarios.find((x) => x.id === r1);
    if (!u) return negocio(route, 404, "Usuario no encontrado.");
    if (metodo === "GET") return ok(route, u);
    if (metodo === "PUT") {
      Object.assign(u, cuerpo, { updatedAt: new Date().toISOString() });
      return ok(route, u);
    }
  }
  if (r0 === "presencia") {
    if (r1 === "ping") return vacio(route);
    return ok(route, d.usuarios.map((u) => ({ id: u.id, nombre: u.nombre, apellido: u.apellido, rol: u.rol, enLinea: u.id === yo?.id, ultimaActividad: AHORA })));
  }

  // ---------- Notificaciones ----------
  if (r0 === "notificaciones") {
    if (metodo === "GET") return ok(route, d.notificaciones);
    if (metodo === "DELETE" && r1) {
      d.notificaciones = d.notificaciones.filter((n) => n.id !== r1);
      return vacio(route);
    }
    const n = d.notificaciones.find((x) => x.id === r1);
    if (n) Object.assign(n, { leida: true, fechaLeida: AHORA });
    else d.notificaciones.forEach((x) => Object.assign(x, { leida: true, fechaLeida: AHORA }));
    return vacio(route);
  }

  // ---------- Catálogos ----------
  if (r0 === "catalogos") {
    const listas: Record<string, Fila[]> = {
      paises: d.paises, regiones: d.regiones, ciudades: d.ciudades, "categorias-proveedor": d.categoriasProveedor,
      servicios: d.servicios, "estados-proveedor": d.estadosProveedor, "estados-proyecto": d.estadosProyecto,
      "etapas-cliente": d.etapasCliente,
    };
    if (r1 === "fases-proyecto") {
      if (metodo === "PUT") {
        const f = d.fasesProyecto.find((x) => String(x.fase) === r2)!;
        Object.assign(f, cuerpo);
        return ok(route, f);
      }
      return ok(route, d.fasesProyecto);
    }
    const lista = listas[r1];
    if (!lista) return noSimulado(route, api);
    if (metodo === "GET") {
      if (r1 === "regiones") return ok(route, lista.filter((x) => x.paisId === url.searchParams.get("paisId")));
      if (r1 === "ciudades") return ok(route, lista.filter((x) => x.regionId === url.searchParams.get("regionId")));
      if (r1 === "estados-proyecto" && url.searchParams.get("fase")) return ok(route, lista.filter((x) => String(x.fase) === url.searchParams.get("fase")));
      return ok(route, lista);
    }
    if (!esAdmin) return vacio(route, 403);
    const nombre = String(cuerpo.nombre ?? "").trim();
    const duplicado = (id?: string) => lista.some((x) => x.id !== id && String(x.nombre).toLowerCase() === nombre.toLowerCase() && (!cuerpo.paisId || x.paisId === cuerpo.paisId) && (!cuerpo.regionId || x.regionId === cuerpo.regionId));
    if (metodo === "POST") {
      if (duplicado()) return negocio(route, 409, "Ya existe un registro con ese nombre.");
      const fila = { ...cuerpo, id: nuevoId(), nombre } as Fila;
      // Como en la base real: el orden es único en toda la lista, y el back corre los siguientes.
      if (typeof fila.orden === "number" && lista.some((x) => x.orden === fila.orden)) lista.forEach((x) => { if (Number(x.orden) >= Number(fila.orden)) x.orden = Number(x.orden) + 1; });
      lista.push(fila);
      return ok(route, fila, 201);
    }
    const fila = lista.find((x) => x.id === r2);
    if (!fila) return negocio(route, 404, "No existe.");
    if (metodo === "PUT") {
      if (duplicado(fila.id)) return negocio(route, 409, "Ya existe un registro con ese nombre.");
      const ocupa = cuerpo.orden === undefined ? undefined : lista.find((x) => x.id !== fila.id && x.orden === cuerpo.orden);
      if (ocupa) ocupa.orden = fila.orden;
      Object.assign(fila, cuerpo);
      return ok(route, fila);
    }
    if (metodo === "DELETE") {
      const enUso =
        (r1 === "estados-proyecto" && d.proyectos.some((p) => p.estadoId === fila.id)) ||
        (r1 === "categorias-proveedor" && d.proveedores.some((p) => p.categoriaId === fila.id));
      if (enUso) return negocio(route, 409, "No se puede eliminar: hay registros que lo están usando.");
      lista.splice(lista.indexOf(fila), 1);
      return vacio(route);
    }
  }

  // ---------- Configuración ----------
  if (r0 === "configuracion") {
    if (r1 === "roles") {
      if (metodo === "GET") return ok(route, d.roles);
      if (r2 === "super_admin" && rol !== "super_admin") return negocio(route, 403, "Solo un super admin puede cambiar ese rol.");
      const r = d.roles.find((x) => x.rol === r2)!;
      Object.assign(r, cuerpo);
      return ok(route, r);
    }
    if (r1 === "opciones") {
      if (metodo === "GET") return ok(route, d.opciones);
      const lista = (d.opciones[r2] ??= []);
      if (metodo === "POST") {
        const fila = { id: nuevoId(), valor: cuerpo.valor, orden: lista.length + 1, protegido: false } as Fila;
        lista.push(fila);
        return ok(route, fila, 201);
      }
      const fila = lista.find((x) => x.id === r3);
      if (!fila) return negocio(route, 404, "No existe.");
      if (metodo === "PUT") return ok(route, Object.assign(fila, cuerpo));
      if (metodo === "DELETE") {
        lista.splice(lista.indexOf(fila), 1);
        return vacio(route);
      }
    }
    if (r1 === "dominios-correo") {
      if (metodo === "GET") return ok(route, d.dominios);
      if (metodo === "POST") {
        const fila = { id: nuevoId(), dominio: String(cuerpo.dominio).toLowerCase() } as Fila;
        d.dominios.push(fila);
        return ok(route, fila, 201);
      }
      if (metodo === "DELETE") {
        d.dominios = d.dominios.filter((x) => x.id !== r2);
        return vacio(route);
      }
    }
  }

  // ---------- Clientes, proveedores y proyectos ----------
  if (r0 === "clientes" || r0 === "proveedores" || r0 === "proyectos") {
    return entidades(route, d, api, r0, partes, metodo, cuerpo, url, rol, esAdmin);
  }
  if (r0 === "historial") return ok(route, [
    { id: "his-1", usuarioId: IDS.miembro, usuarioNombre: "Mia Miembro", accion: "creacion", campo: null, valorAnterior: null, valorNuevo: null, fecha: AHORA },
  ]);

  // ---------- Panel de Project Managers ----------
  if (r0 === "panel" && r1 === "project-managers") return ok(route, panel(d, rol, esAdmin));

  // ---------- Invitaciones ----------
  if (r0 === "invitaciones") {
    if (r1 === "mia") {
      const mia = d.invitaciones.find((i) => i.email === `qa.${rol}@agencianextmkt.com` && i.estado === "Pendiente");
      return mia ? ok(route, mia) : negocio(route, 404, "No tienes invitaciones pendientes.");
    }
    const invitacion = d.invitaciones.find((i) => i.id === r1);
    if (invitacion && r2 === "aceptar") {
      const nuevo = usuario(IDS[rol], String(cuerpo.nombre), String(cuerpo.apellido), String(invitacion.email), String(invitacion.rol));
      d.usuarios.push(nuevo);
      Object.assign(invitacion, { estado: "Aceptada", fechaRespuesta: AHORA });
      return ok(route, nuevo);
    }
    if (invitacion && r2 === "rechazar") {
      Object.assign(invitacion, { estado: "Rechazada", fechaRespuesta: AHORA });
      return vacio(route);
    }
    if (!esAdmin) return vacio(route, 403);
    if (metodo === "GET") return ok(route, d.invitaciones);
    if (metodo === "POST" && !r1) {
      const email = String(cuerpo.email ?? "").toLowerCase();
      if (!email.endsWith("@agencianextmkt.com")) return negocio(route, 400, "Solo se permiten correos del dominio @agencianextmkt.com.");
      const inv = { id: nuevoId(), email, rol: cuerpo.rol ?? "miembro", mensaje: cuerpo.mensaje ?? null, estado: "Pendiente", invitadoPorNombre: `${yo!.nombre} ${yo!.apellido}`, createdAt: AHORA, fechaRespuesta: null } as Fila;
      d.invitaciones.push(inv);
      return ok(route, inv, 201);
    }
    if (metodo === "POST" && r1 === "lote") {
      const enviadas: Fila[] = [];
      const fallidas: { email: string; motivo: string }[] = [];
      for (const dest of (cuerpo.destinatarios as { email: string; rol: string }[]) ?? []) {
        const email = dest.email.toLowerCase();
        if (!email.endsWith("@agencianextmkt.com")) {
          fallidas.push({ email, motivo: "Solo se permiten correos del dominio @agencianextmkt.com." });
          continue;
        }
        if (d.usuarios.some((u) => u.email === email)) {
          fallidas.push({ email, motivo: "Ya tiene una cuenta en Nexit." });
          continue;
        }
        const inv = { id: nuevoId(), email, rol: dest.rol, mensaje: cuerpo.mensaje ?? null, estado: "Pendiente", invitadoPorNombre: `${yo!.nombre} ${yo!.apellido}`, createdAt: AHORA, fechaRespuesta: null } as Fila;
        d.invitaciones.push(inv);
        enviadas.push(inv);
      }
      return ok(route, { enviadas, fallidas });
    }
    if (metodo === "DELETE") {
      d.invitaciones = d.invitaciones.filter((x) => x.id !== r1);
      return vacio(route);
    }
  }

  // ---------- Solicitudes de eliminación ----------
  if (r0 === "solicitudeseliminacion") {
    if (r1 === "pendientes-para-mi") return ok(route, d.solicitudes.filter((s) => s.estado === "pendiente_gerente" && s.gerenteResponsableId === yo?.id));
    if (metodo === "GET" && !r1) return ok(route, esAdmin ? d.solicitudes : d.solicitudes.filter((s) => s.solicitadoPorId === yo?.id));
    if (metodo === "POST" && !r1) {
      const coleccion = { cliente: d.clientes, proveedor: d.proveedores, proyecto: d.proyectos }[String(cuerpo.tipoEntidad)] ?? [];
      const ent = coleccion.find((x) => x.id === cuerpo.entidadId);
      // Como el back: un proyecto con director distinto de quien pide espera primero a ese director.
      const gerente = cuerpo.tipoEntidad === "proyecto" && ent?.gerenteId && ent.gerenteId !== yo!.id ? ent.gerenteId : null;
      const sol = {
        id: nuevoId(), tipoEntidad: cuerpo.tipoEntidad, entidadId: cuerpo.entidadId, entidadNombre: ent?.nombre ?? "",
        solicitadoPorId: yo!.id, motivo: cuerpo.motivo ?? null, estado: gerente ? "pendiente_gerente" : "pendiente_admin", gerenteResponsableId: gerente,
        aprobadoPorGerenteId: null, aprobadoPorGerenteEn: null, revisadoPorId: null, revisadoEn: null, comentarioRevision: null,
        createdAt: new Date().toISOString(),
      } as Fila;
      d.solicitudes.unshift(sol);
      return ok(route, sol, 201);
    }
    const sol = d.solicitudes.find((s) => s.id === r1);
    if (!sol) return negocio(route, 404, "No existe la solicitud.");
    if (metodo === "GET") return ok(route, sol);
    if (r2 === "aprobar-gerente" || r2 === "rechazar-gerente") {
      if (sol.estado !== "pendiente_gerente") return negocio(route, 400, "Esta solicitud no está esperando la aprobación de un gerente.");
      if (sol.gerenteResponsableId !== yo?.id) return negocio(route, 403, "Solo el gerente responsable de este proyecto puede decidir esta solicitud.");
      if (r2 === "aprobar-gerente") Object.assign(sol, { estado: "pendiente_admin", aprobadoPorGerenteId: yo!.id, aprobadoPorGerenteEn: AHORA });
      else Object.assign(sol, { estado: "rechazada", revisadoPorId: yo!.id, revisadoEn: AHORA, comentarioRevision: cuerpo.comentario ?? null });
      return ok(route, sol);
    }
    if (!esAdmin) return vacio(route, 403);
    if (sol.estado !== "pendiente_admin") return negocio(route, 400, "Esta solicitud no está esperando la decisión de un administrador.");
    if (!String(sol.estado).startsWith("pendiente")) return negocio(route, 409, "Esta solicitud ya fue decidida.");
    if (r2 === "rechazar") Object.assign(sol, { estado: "rechazada", revisadoPorId: yo!.id, revisadoEn: AHORA, comentarioRevision: cuerpo.comentario ?? null });
    if (r2 === "aprobar") {
      Object.assign(sol, { estado: "aprobada", revisadoPorId: yo!.id, revisadoEn: AHORA, comentarioRevision: cuerpo.comentario ?? null });
      const coleccion = { cliente: d.clientes, proveedor: d.proveedores, proyecto: d.proyectos }[String(sol.tipoEntidad)]!;
      const i = coleccion.findIndex((x) => x.id === sol.entidadId);
      if (i >= 0) coleccion.splice(i, 1);
    }
    return ok(route, sol);
  }

  return noSimulado(route, api);
}

function noSimulado(route: Route, api: FakeApi) {
  api.noSimulado.push(`${route.request().method()} ${new URL(route.request().url()).pathname}`);
  return negocio(route, 501, "El simulador de pruebas no conoce esta ruta.");
}

function archivo(route: Route, permitido: boolean) {
  if (!permitido) return vacio(route, 403);
  return route.fulfill({
    status: 200,
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": 'attachment; filename="exportado.xlsx"',
    },
    body: Buffer.from("PK\u0003\u0004 archivo de prueba"),
  });
}

async function entidades(
  route: Route, d: Datos, api: FakeApi, tipo: "clientes" | "proveedores" | "proyectos", partes: string[],
  metodo: string, cuerpo: Record<string, unknown>, url: URL, rol: RolQa, esAdmin: boolean,
) {
  const lista = d[tipo];
  const [, r1, r2, r3, r4] = partes;
  const singular = { clientes: "cliente", proveedores: "proveedor", proyectos: "proyecto" }[tipo];

  if (r1 === "exportar") return archivo(route, true);
  if (r1 === "importar") return ok(route, { creados: 0, actualizados: 0, errores: [] });
  if (r1 === "prioridad") {
    const clave = { clientes: "clienteId", proveedores: "proveedorId", proyectos: "proyectoId" }[tipo];
    return ok(route, lista.map((x) => ({ [clave]: x.id, nombre: x.nombre, puntaje: 10, razones: [] })));
  }
  if (r1 === "mios") return ok(route, d.proveedores.filter((p) => d.colaboradores.has(p.id)));
  if (r1 === "pagina") return ok(route, paginaProyectos(d, url));

  if (!r1) {
    if (metodo === "GET") return ok(route, lista);
    if (metodo === "POST") {
      const nombre = String(cuerpo.nombre ?? "").trim();
      if (!nombre) return ok(route, { title: "One or more validation errors occurred.", status: 400, errors: { Nombre: ["El nombre es obligatorio."] } }, 400);
      if (tipo !== "proyectos" && lista.some((x) => String(x.nombre).toLowerCase() === nombre.toLowerCase()))
        return ok(route, { title: "One or more validation errors occurred.", status: 400, errors: { Nombre: [`Ya existe un ${singular} con ese nombre.`] } }, 400);
      if (tipo === "proyectos" && cuerpo.gerenteId && !esAdmin) return vacio(route, 403);
      if (tipo === "proveedores" && chocaConLaBase(cuerpo)) return negocio(route, 409, "La operación no pudo completarse por una restricción de datos.");
      const fila = { ...cuerpo, id: nuevoId(), version: 1, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), colaboradores: [] } as Fila;
      if (tipo === "proyectos" && rol === "manager") fila.gerenteId = IDS.manager;
      lista.push(fila);
      return ok(route, fila, 201);
    }
  }

  const fila = lista.find((x) => x.id === r1);
  if (!fila) return negocio(route, 404, `No se encontró el ${singular}.`);

  if (!r2) {
    if (metodo === "GET") return ok(route, fila);
    if (metodo === "PUT") {
      if (cuerpo.version !== undefined && cuerpo.version !== fila.version)
        return negocio(route, 409, "Otra persona modificó este registro mientras lo editabas.", "conflicto_edicion");
      const nombre = String(cuerpo.nombre ?? "").trim();
      if (!nombre) return ok(route, { title: "One or more validation errors occurred.", status: 400, errors: { Nombre: ["El nombre es obligatorio."] } }, 400);
      if (tipo === "proveedores" && chocaConLaBase(cuerpo)) return negocio(route, 409, "La operación no pudo completarse por una restricción de datos.");
      Object.assign(fila, cuerpo, { version: Number(fila.version) + 1, updatedAt: new Date().toISOString() });
      return ok(route, fila);
    }
    if (metodo === "DELETE") {
      if (rol !== "super_admin") return vacio(route, 403);
      if (tipo === "clientes" && d.proyectos.some((p) => p.clienteId === fila.id))
        return negocio(route, 409, "No se puede eliminar: el cliente tiene proyectos asociados.");
      lista.splice(lista.indexOf(fila), 1);
      return vacio(route);
    }
  }

  // Como el back: solo el Project Manager del proyecto o un admin; el promedio del proveedor se recalcula.
  if (tipo === "proyectos" && r2 === "proveedores" && r4 === "calificacion" && metodo === "PUT") {
    if (!esAdmin && fila.gerenteId !== IDS[rol]) return negocio(route, 403, "Solo el Project Manager de este proyecto o un administrador puede calificar a sus proveedores.");
    if (!(fila.proveedorIds as string[]).includes(r3)) return negocio(route, 400, "Ese proveedor no está asignado a este proyecto.");
    const nota = { proveedorId: r3, calificacion: (cuerpo.calificacion ?? null) as number | null, calificadoEn: cuerpo.calificacion ? new Date().toISOString() : null };
    const otras = notasDe(fila).filter((c) => c.proveedorId !== r3);
    fila.calificacionesProveedores = nota.calificacion === null ? otras : [...otras, nota];
    const todas = d.proyectos.flatMap(notasDe).filter((c) => c.proveedorId === r3).map((c) => c.calificacion ?? 0);
    Object.assign(d.proveedores.find((p) => p.id === r3)!, {
      scoreProyectos: todas.length ? Math.round((todas.reduce((a, b) => a + b, 0) / todas.length) * 10) / 10 : null,
      proyectosCalificados: todas.length,
    });
    return ok(route, nota);
  }
  if (r2 === "colaboradores") {
    const yo = d.usuarios.find((u) => u.id === IDS[rol])!;
    const otros = (fila.colaboradores as { usuarioId: string }[]).filter((c) => c.usuarioId !== yo.id);
    if (metodo === "POST") {
      d.colaboradores.add(fila.id);
      fila.colaboradores = [...otros, { usuarioId: yo.id, nombre: `${yo.nombre} ${yo.apellido}` }];
    } else {
      d.colaboradores.delete(fila.id);
      fila.colaboradores = otros;
    }
    return vacio(route);
  }
  if (r2 === "notas") {
    if (metodo === "GET") return ok(route, d.notas.filter((n) => n.clienteId === fila.id));
    if (metodo === "POST") {
      const nota = { id: nuevoId(), clienteId: fila.id, area: cuerpo.area ?? "General", nota: cuerpo.nota, autorId: IDS[rol], autorNombre: "Quien prueba", fecha: new Date().toISOString() } as Fila;
      d.notas.unshift(nota);
      return ok(route, nota, 201);
    }
    if (metodo === "DELETE") {
      d.notas = d.notas.filter((n) => n.id !== r3);
      return vacio(route);
    }
  }
  if (r2 === "seguimiento") {
    if (metodo === "GET") return ok(route, d.seguimiento.filter((s) => s.proyectoId === fila.id));
    const seg = { ...cuerpo, id: nuevoId(), proyectoId: fila.id, autorId: IDS[rol], fecha: new Date().toISOString(), createdAt: new Date().toISOString() } as Fila;
    d.seguimiento.unshift(seg);
    return ok(route, seg, 201);
  }
  if (r2 === "adjuntos") {
    const campo = `${singular}Id`;
    if (metodo === "GET" && !r3) return ok(route, d.adjuntos.filter((a) => a[campo] === fila.id));
    if (r4 === "descargar") return ok(route, { url: "https://example.com/archivo.pdf" });
    if (metodo === "POST") {
      const url = String(cuerpo.url ?? "");
      if (r3 !== "subir" && !/^https?:\/\/[^\s/]+\.[^\s]+/.test(url)) return negocio(route, 400, "El link no es una dirección web válida.");
      const adj = { id: nuevoId(), [campo]: fila.id, nombre: cuerpo.nombre ?? "archivo.pdf", url, tipo: cuerpo.tipo ?? "link", fecha: new Date().toISOString(), createdAt: new Date().toISOString() } as Fila;
      d.adjuntos.push(adj);
      return ok(route, adj, 201);
    }
    if (metodo === "DELETE") {
      if (!esAdmin) return vacio(route, 403);
      d.adjuntos = d.adjuntos.filter((a) => a.id !== r3);
      return vacio(route);
    }
  }
  return noSimulado(route, api);
}

const notasDe = (p: Fila) => (p.calificacionesProveedores ?? []) as { proveedorId: string; calificacion: number | null }[];

function paginaProyectos(d: Datos, url: URL) {
  const q = (url.searchParams.get("q") ?? "").toLowerCase();
  const estadoId = url.searchParams.get("estadoId");
  const clienteId = url.searchParams.get("clienteId");
  const gerenteId = url.searchParams.get("gerenteId");
  const alerta = url.searchParams.get("alerta");
  const page = Number(url.searchParams.get("page") ?? 1);
  const pageSize = Number(url.searchParams.get("pageSize") ?? 12);
  let items = d.proyectos.filter(
    (p) =>
      (!q || String(p.nombre).toLowerCase().includes(q)) &&
      (!estadoId || p.estadoId === estadoId) &&
      (!clienteId || p.clienteId === clienteId) &&
      (!gerenteId || p.gerenteId === gerenteId),
  );
  const tipo = url.searchParams.get("tipo");
  if (tipo) items = items.filter((p) => p.tipoProyecto === tipo);
  if (alerta === "sinProveedor") items = items.filter((p) => !(p.proveedorIds as string[]).length);
  if (alerta === "sinPm") items = items.filter((p) => !p.gerenteId);
  if (alerta === "proximos7" || alerta === "proximos30") items = [];
  const todos = d.proyectos;
  return {
    items: items.slice((page - 1) * pageSize, page * pageSize),
    total: items.length,
    pagina: page,
    tamanoPagina: pageSize,
    resumen: {
      total: todos.length,
      enCurso: todos.filter((p) => p.estadoId === "est-curso").length,
      proximos30Dias: 0,
      proximos7Dias: 0,
      sinProveedor: todos.filter((p) => !(p.proveedorIds as string[]).length).length,
      sinGerente: todos.filter((p) => !p.gerenteId).length,
    },
  };
}

function panel(d: Datos, rol: RolQa, esAdmin: boolean) {
  const resumenPm = (id: string | null, nombre: string, email: string | null, iniciales: string | null) => {
    const proyectos = d.proyectos.filter((p) => (p.gerenteId ?? null) === id);
    return {
      id, nombre, email, iniciales, activo: true,
      totalProyectos: proyectos.length, totalPersonas: proyectos.reduce((n, p) => n + (p.equipo as unknown[]).length, 0),
      totalClientes: new Set(proyectos.map((p) => p.clienteId).filter(Boolean)).size,
      totalProveedores: new Set(proyectos.flatMap((p) => p.proveedorIds as string[])).size,
      proyectos: proyectos.map((p) => ({
        id: p.id, nombre: p.nombre, cliente: d.clientes.find((c) => c.id === p.clienteId)?.nombre ?? null,
        estado: d.estadosProyecto.find((e) => e.id === p.estadoId)?.nombre ?? "", porcentajeAvance: p.porcentajeAvance,
        fechaEvento: p.fechaEvento, prioridad: p.prioridad, personas: (p.equipo as unknown[]).length,
        proveedores: (p.proveedorIds as string[]).map((id) => d.proveedores.find((x) => x.id === id)?.nombre ?? ""),
      })),
      personas: proyectos.flatMap((p) => (p.equipo as { nombre: string; cargo: string }[]).map((m) => ({ nombre: m.nombre, cargo: m.cargo, proyectos: 1 }))),
      clientes: [...new Set(proyectos.map((p) => p.clienteId).filter(Boolean))].map((id) => ({ id, nombre: d.clientes.find((c) => c.id === id)?.nombre, proyectos: 1 })),
      proveedores: [...new Set(proyectos.flatMap((p) => p.proveedorIds as string[]))].map((id) => ({ id, nombre: d.proveedores.find((x) => x.id === id)?.nombre, proyectos: 1 })),
    };
  };
  const mario = resumenPm(IDS.manager, "Mario Manager", "qa.manager@agencianextmkt.com", "MM");
  const sin = resumenPm(null, "Sin Project Manager", null, null);
  const visibles = esAdmin ? [mario] : rol === "manager" ? [mario] : [];
  return {
    resumen: {
      projectManagersConProyectos: mario.totalProyectos ? 1 : 0, projectManagersSinProyectos: mario.totalProyectos ? 0 : 1,
      totalProyectos: d.proyectos.length, proyectosSinProjectManager: sin.totalProyectos, personasEnProyectos: mario.totalPersonas,
      clientesActivos: d.clientes.filter((c) => c.estado === "Activo").length, proveedoresActivos: d.proveedores.length,
    },
    projectManagers: visibles,
    sinProjectManager: esAdmin ? sin : null,
  };
}
