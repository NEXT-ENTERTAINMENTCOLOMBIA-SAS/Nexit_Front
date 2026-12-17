import { describe, expect, it } from "vitest";
import type { EstadoProyecto, Proyecto, SolicitudEliminacion } from "@/types/api";
import { calcularIndicadores, calcularPendientes, filtrarAlcance, proximosEventos, solicitudesParaDecidir } from "./derivar";

const estados: EstadoProyecto[] = [
  { id: "plan", nombre: "Planeación interna", fase: 1, orden: 1 },
  { id: "curso", nombre: "En curso", fase: 2, orden: 1 },
  { id: "fact", nombre: "Facturado", fase: 3, orden: 1 },
  { id: "canc", nombre: "Cancelado", fase: 3, orden: 2 },
];

function proyecto(id: string, p: Partial<Proyecto> = {}): Proyecto {
  return {
    id, nombre: id, estadoId: "curso", porcentajeAvance: 0, propuestaEstado: "No enviada", pagado: false, equipo: [], proveedorIds: ["prov"],
    gerenteId: "pm", fechaEvento: "2026-12-20T00:00:00Z", valor: null, moneda: "COP", createdAt: "", version: 1, ...p,
  };
}

const HOY = new Date(2026, 11, 17, 9, 0); // 17 de diciembre de 2026

describe("Inicio: alcance", () => {
  const ps = [proyecto("mio", { gerenteId: "yo" }), proyecto("equipo", { equipo: [{ rol: "Productora", nombre: "Alicia Medina" }] }), proyecto("otro")];
  it("Mis proyectos = soy el PM o estoy en el equipo con mi nombre", () => {
    expect(filtrarAlcance(ps, "mios", { id: "yo", displayName: "alicia medina" }).map((p) => p.id)).toEqual(["mio", "equipo"]);
  });
  it("Todo el equipo = todos", () => {
    expect(filtrarAlcance(ps, "equipo", { id: "yo", displayName: "x" })).toHaveLength(3);
  });
});

describe("Inicio: indicadores", () => {
  it("cuenta eventos de los próximos 7 días, sin proveedor y sin PM solo en proyectos abiertos, y suma lo facturado sin pago por moneda", () => {
    const ps = [
      proyecto("hoy", { fechaEvento: "2026-12-17T00:00:00Z" }),
      proyecto("en6", { fechaEvento: "2026-12-23T00:00:00Z", proveedorIds: [] }),
      proyecto("en7", { fechaEvento: "2026-12-24T00:00:00Z", gerenteId: null }),
      proyecto("ayer", { fechaEvento: "2026-12-16T00:00:00Z" }),
      proyecto("cancelado", { estadoId: "canc", proveedorIds: [], gerenteId: null }),
      proyecto("fact1", { estadoId: "fact", valor: 1000, fechaEvento: null }),
      proyecto("fact2", { estadoId: "fact", valor: 50, moneda: "USD", fechaEvento: null }),
      proyecto("pagado", { estadoId: "fact", valor: 9, pagado: true, fechaEvento: null }),
    ];
    const r = calcularIndicadores(ps, estados, HOY);
    expect(r.semana.map((p) => p.id)).toEqual(["hoy", "en6"]);
    expect(r.sinProveedor.map((p) => p.id)).toEqual(["en6"]);
    expect(r.sinPm.map((p) => p.id)).toEqual(["en7"]);
    expect(r.facturadoSinPago.map((p) => p.id)).toEqual(["fact1", "fact2"]);
    expect(r.porCobrar).toEqual({ COP: 1000, USD: 50 });
  });
});

describe("Inicio: para resolver", () => {
  it("pone primero solicitudes y lo urgente (evento en menos de 30 días), y no incluye proyectos cerrados", () => {
    const ps = [
      proyecto("lejos", { proveedorIds: [], fechaEvento: "2027-06-01T00:00:00Z" }),
      proyecto("pronto", { gerenteId: null, fechaEvento: "2026-12-28T00:00:00Z" }),
      proyecto("sinfecha", { fechaEvento: null }),
      proyecto("cerrado", { estadoId: "canc", proveedorIds: [], fechaEvento: null }),
      proyecto("cobrar", { estadoId: "fact", fechaEvento: "2026-11-01T00:00:00Z" }),
    ];
    const sol = { id: "s1", estado: "pendiente_admin" } as SolicitudEliminacion;
    const r = calcularPendientes(ps, estados, [sol], HOY);
    expect(r.map((x) => x.clave)).toEqual(["sol-s1", "pm-pronto", "pago-cobrar", "prov-lejos", "fecha-sinfecha"]);
  });
});

describe("Inicio: próximos eventos y solicitudes", () => {
  it("próximos eventos desde hoy, en orden, sin los cerrados", () => {
    const ps = [proyecto("b", { fechaEvento: "2027-01-10T00:00:00Z" }), proyecto("a", { fechaEvento: "2026-12-18T00:00:00Z" }), proyecto("pasado", { fechaEvento: "2026-12-01T00:00:00Z" }), proyecto("c", { estadoId: "canc" })];
    expect(proximosEventos(ps, estados, HOY).map((p) => p.id)).toEqual(["a", "b"]);
  });
  it("un admin decide las pendientes de admin; un director, las pendientes de gerente", () => {
    const s = [{ id: "1", estado: "pendiente_admin" }, { id: "2", estado: "pendiente_gerente" }, { id: "3", estado: "aprobada" }] as SolicitudEliminacion[];
    expect(solicitudesParaDecidir(s, true).map((x) => x.id)).toEqual(["1"]);
    expect(solicitudesParaDecidir(s, false).map((x) => x.id)).toEqual(["2"]);
  });
});
