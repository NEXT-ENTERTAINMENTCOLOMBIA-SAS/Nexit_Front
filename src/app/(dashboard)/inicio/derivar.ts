import { ESTADOS_PROYECTO_TERMINALES } from "@/lib/constants";
import type { EstadoProyecto, Proyecto, SolicitudEliminacion } from "@/types/api";

/**
 * Lo que muestra Inicio, calculado a partir de los proyectos que ya devuelve `GET /api/proyectos`.
 * Nexit_Back no tiene un endpoint de "pendientes de hoy": todo se deriva aquí, en el navegador, con los
 * mismos criterios que usan los filtros de Proyectos (sin proveedor, sin Project Manager, evento en 7
 * días). Funciones puras para poder probarlas sin pantalla.
 */

export type Alcance = "mios" | "equipo";

export interface Persona {
  id: string;
  displayName: string;
}

const DIA = 86_400_000;

function inicioDelDia(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** Fecha del evento como día local (la API la manda a medianoche UTC; se toma solo la parte AAAA-MM-DD). */
export function diaEvento(p: Proyecto): number | null {
  const iso = p.fechaEvento?.slice(0, 10);
  if (!iso) return null;
  const [a, m, d] = iso.split("-").map(Number);
  if (!a || !m || !d) return null;
  return new Date(a, m - 1, d).getTime();
}

function normalizar(s: string | null | undefined): string {
  return (s ?? "").trim().toLowerCase();
}

/** "Mis proyectos": los que tengo como Project Manager o donde aparezco en el equipo con mi nombre. */
export function filtrarAlcance(proyectos: Proyecto[], alcance: Alcance, yo: Persona | null): Proyecto[] {
  if (alcance === "equipo" || !yo) return proyectos;
  const nombre = normalizar(yo.displayName);
  return proyectos.filter((p) => p.gerenteId === yo.id || (nombre && p.equipo.some((m) => normalizar(m.nombre) === nombre)));
}

export function idsTerminales(estados: EstadoProyecto[]): Set<string> {
  return new Set(estados.filter((e) => ESTADOS_PROYECTO_TERMINALES.has(normalizar(e.nombre))).map((e) => e.id));
}

export function estadoFacturado(estados: EstadoProyecto[]): EstadoProyecto | undefined {
  return estados.find((e) => normalizar(e.nombre) === "facturado");
}

export interface Indicadores {
  semana: Proyecto[];
  sinProveedor: Proyecto[];
  sinPm: Proyecto[];
  facturadoSinPago: Proyecto[];
  /** Total por moneda de lo facturado sin pago (puede haber COP y USD a la vez). */
  porCobrar: Record<string, number>;
}

export function calcularIndicadores(proyectos: Proyecto[], estados: EstadoProyecto[], hoy: Date): Indicadores {
  const terminales = idsTerminales(estados);
  const facturado = estadoFacturado(estados);
  const desde = inicioDelDia(hoy);
  const hasta = desde + 7 * DIA;
  const abiertos = proyectos.filter((p) => !terminales.has(p.estadoId));
  const semana = abiertos
    .filter((p) => {
      const d = diaEvento(p);
      return d !== null && d >= desde && d < hasta;
    })
    .sort((a, b) => (diaEvento(a) ?? 0) - (diaEvento(b) ?? 0));
  const facturadoSinPago = facturado ? proyectos.filter((p) => p.estadoId === facturado.id && !p.pagado) : [];
  const porCobrar: Record<string, number> = {};
  for (const p of facturadoSinPago) {
    if (p.valor == null) continue;
    const moneda = p.moneda || "COP";
    porCobrar[moneda] = (porCobrar[moneda] ?? 0) + p.valor;
  }
  return {
    semana,
    sinProveedor: abiertos.filter((p) => p.proveedorIds.length === 0),
    sinPm: abiertos.filter((p) => !p.gerenteId),
    facturadoSinPago,
    porCobrar,
  };
}

export type TipoPendiente = "sinProveedor" | "sinPm" | "sinFecha" | "pago" | "solicitud";

export interface Pendiente {
  clave: string;
  tipo: TipoPendiente;
  urgencia: "alta" | "media" | "baja";
  proyecto?: Proyecto;
  solicitud?: SolicitudEliminacion;
}

const PESO = { alta: 0, media: 1, baja: 2 } as const;

/**
 * "Para resolver": lo que falta en los proyectos abiertos (proveedor, Project Manager, fecha), lo
 * facturado sin pago y las solicitudes de eliminación que esperan mi decisión. Urgente primero; dentro
 * de cada grupo, el evento más cercano primero.
 */
export function calcularPendientes(proyectos: Proyecto[], estados: EstadoProyecto[], solicitudes: SolicitudEliminacion[], hoy: Date): Pendiente[] {
  const terminales = idsTerminales(estados);
  const facturado = estadoFacturado(estados);
  const limiteUrgente = inicioDelDia(hoy) + 30 * DIA;
  const lista: Pendiente[] = [];

  for (const s of solicitudes) lista.push({ clave: `sol-${s.id}`, tipo: "solicitud", urgencia: "alta", solicitud: s });

  for (const p of proyectos) {
    const d = diaEvento(p);
    const pronto = d !== null && d < limiteUrgente;
    if (facturado && p.estadoId === facturado.id && !p.pagado) lista.push({ clave: `pago-${p.id}`, tipo: "pago", urgencia: "media", proyecto: p });
    if (terminales.has(p.estadoId)) continue;
    if (p.proveedorIds.length === 0) lista.push({ clave: `prov-${p.id}`, tipo: "sinProveedor", urgencia: pronto ? "alta" : "media", proyecto: p });
    if (!p.gerenteId) lista.push({ clave: `pm-${p.id}`, tipo: "sinPm", urgencia: pronto ? "alta" : "media", proyecto: p });
    if (d === null) lista.push({ clave: `fecha-${p.id}`, tipo: "sinFecha", urgencia: "baja", proyecto: p });
  }

  return lista.sort((a, b) => {
    const porUrgencia = PESO[a.urgencia] - PESO[b.urgencia];
    if (porUrgencia) return porUrgencia;
    const da = a.proyecto ? (diaEvento(a.proyecto) ?? Infinity) : -Infinity;
    const db = b.proyecto ? (diaEvento(b.proyecto) ?? Infinity) : -Infinity;
    return da - db;
  });
}

/** Próximos eventos desde hoy, en orden de fecha (los cerrados no). */
export function proximosEventos(proyectos: Proyecto[], estados: EstadoProyecto[], hoy: Date, cuantos = 6): Proyecto[] {
  const terminales = idsTerminales(estados);
  const desde = inicioDelDia(hoy);
  return proyectos
    .filter((p) => !terminales.has(p.estadoId) && (diaEvento(p) ?? -1) >= desde)
    .sort((a, b) => (diaEvento(a) ?? 0) - (diaEvento(b) ?? 0))
    .slice(0, cuantos);
}

/** Solicitudes que esperan MI decisión: un admin decide las que ya pasaron por el director; un director
 *  endosa las de sus proyectos (esas vienen ya filtradas de `pendientes-para-mi`). */
export function solicitudesParaDecidir(todas: SolicitudEliminacion[], esAdmin: boolean): SolicitudEliminacion[] {
  return esAdmin ? todas.filter((s) => s.estado === "pendiente_admin") : todas.filter((s) => s.estado === "pendiente_gerente");
}
