"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { EmptyState } from "@/components/ui/primitives";
import { MenuRapido } from "@/components/ui/MenuRapido";
import { useAtajos } from "@/hooks/use-atajos";
import { useLiveRefresh } from "@/hooks/use-live-refresh";
import { PROJECT_STATUS_COLORS, statusColor } from "@/lib/constants";
import { formatMoney } from "@/lib/money";
import { textos } from "@/lib/textos";
import { proyectosApi } from "@/services/api/proyectos-service";
import { solicitudesEliminacionApi } from "@/services/api/solicitudes-eliminacion-service";
import { usuariosApi } from "@/services/api/usuarios-service";
import { useAuthStore } from "@/store/auth-store";
import { useCatalogosStore } from "@/store/catalogos-store";
import { useClientesStore } from "@/store/clientes-store";
import { useProvidersStore } from "@/store/providers-store";
import type { Proyecto, SolicitudEliminacion, UsuarioEquipo } from "@/types/api";
import { useCambiosProyecto } from "../proyectos/use-cambios-proyecto";
import { calcularIndicadores, calcularPendientes, diaEvento, estadoFacturado, filtrarAlcance, proximosEventos, solicitudesParaDecidir, type Alcance, type Pendiente } from "./derivar";
import styles from "@/styles/dashboard.module.css";

const t = textos.inicio;
const ALCANCE_KEY = "nexit:inicio-alcance";

const fechaLarga = new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long" });
const fechaCorta = new Intl.DateTimeFormat("es-CO", { day: "2-digit", month: "short" });
const mesCorto = new Intl.DateTimeFormat("es-CO", { month: "short" });

function fechaDe(p: Proyecto, fmt: Intl.DateTimeFormat): string {
  const d = diaEvento(p);
  return d === null ? "" : fmt.format(new Date(d)).replace(".", "");
}

/** Qué tecla resuelve cada tipo de pendiente, y con qué texto. */
const ACCION: Record<Pendiente["tipo"], string> = {
  sinProveedor: t.accionAsignar,
  sinPm: t.accionAsignar,
  sinFecha: t.accionPonerFecha,
  pago: t.accionRegistrarPago,
  solicitud: t.accionVer,
};

export default function InicioPage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const rol = user?.rol;
  const esAdmin = rol === "admin" || rol === "super_admin";
  const { estadosProyecto, fetchBase } = useCatalogosStore();
  const { items: clientes, fetchAll: fetchClientes } = useClientesStore();
  const { items: proveedores, fetchAll: fetchProveedores } = useProvidersStore();

  const [proyectos, setProyectos] = useState<Proyecto[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [solicitudes, setSolicitudes] = useState<SolicitudEliminacion[]>([]);
  const [equipo, setEquipo] = useState<UsuarioEquipo[]>([]);
  const [alcance, setAlcance] = useState<Alcance>("mios");
  const [hoy] = useState(() => new Date());

  useEffect(() => {
    void fetchBase();
    void fetchClientes();
    void fetchProveedores();
  }, [fetchBase, fetchClientes, fetchProveedores]);

  useEffect(() => {
    try {
      const guardado = window.localStorage.getItem(ALCANCE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restaura la preferencia una sola vez al montar
      if (guardado === "mios" || guardado === "equipo") setAlcance(guardado);
    } catch {
      // sin almacenamiento: queda "Mis proyectos"
    }
  }, []);

  function cambiarAlcance(a: Alcance) {
    setAlcance(a);
    try {
      window.localStorage.setItem(ALCANCE_KEY, a);
    } catch {
      // sin almacenamiento: vale para esta visita
    }
  }

  const cargar = useCallback(async () => {
    try {
      setProyectos(await proyectosApi.list());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron cargar los proyectos.");
    }
    try {
      const sols = esAdmin ? await solicitudesEliminacionApi.list() : rol === "manager" ? await solicitudesEliminacionApi.pendientesParaMi() : [];
      setSolicitudes(solicitudesParaDecidir(sols, esAdmin));
    } catch {
      setSolicitudes([]);
    }
  }, [esAdmin, rol]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial
    void cargar();
  }, [cargar]);
  useLiveRefresh(() => void cargar());

  useEffect(() => {
    usuariosApi.equipo().then(setEquipo).catch(() => setEquipo([]));
  }, []);

  const yo = user ? { id: user.id, displayName: user.displayName } : null;
  const visibles = useMemo(() => filtrarAlcance(proyectos ?? [], alcance, yo), [proyectos, alcance, yo?.id, yo?.displayName]); // eslint-disable-line react-hooks/exhaustive-deps
  const ind = useMemo(() => calcularIndicadores(visibles, estadosProyecto, hoy), [visibles, estadosProyecto, hoy]);
  const pendientes = useMemo(() => calcularPendientes(visibles, estadosProyecto, solicitudes, hoy), [visibles, estadosProyecto, solicitudes, hoy]);
  const eventos = useMemo(() => proximosEventos(visibles, estadosProyecto, hoy), [visibles, estadosProyecto, hoy]);

  const clienteNombre = useCallback((id?: string | null) => clientes.find((c) => c.id === id)?.nombre, [clientes]);
  const estadoNombre = useCallback((id: string) => estadosProyecto.find((e) => e.id === id)?.nombre ?? "", [estadosProyecto]);

  // --- Acciones sin salir de Inicio ----------------------------------------------------------------
  const alTerminar = useCallback(
    (guardados: Proyecto[], huboFallos: boolean) => {
      if (huboFallos) return void cargar();
      setProyectos((ps) => ps && ps.map((p) => guardados.find((g) => g.id === p.id) ?? p));
    },
    [cargar],
  );
  const cambiar = useCambiosProyecto(alTerminar);
  const [menu, setMenu] = useState<{ tipo: "proveedor" | "pm"; proyecto: Proyecto; ancla: HTMLElement | null } | null>(null);

  function resolver(item: Pendiente, ancla: HTMLElement | null) {
    const p = item.proyecto;
    if (item.tipo === "solicitud") return router.push(esAdmin ? "/usuarios" : "/project-managers");
    if (!p) return;
    if (item.tipo === "sinProveedor") return setMenu({ tipo: "proveedor", proyecto: p, ancla });
    if (item.tipo === "sinPm") return esAdmin ? setMenu({ tipo: "pm", proyecto: p, ancla }) : router.push(`/proyectos?open=${p.id}`);
    if (item.tipo === "sinFecha") return router.push(`/proyectos?open=${p.id}`);
    if (item.tipo === "pago") {
      void cambiar([p], () => ({ pagado: true, fechaPago: new Date().toISOString().slice(0, 10) }), () => t.pagoRegistrado(p.nombre));
    }
  }

  // --- Teclado: flechas por la lista y Enter resuelve la fila activa --------------------------------
  const [activa, setActiva] = useState(0);
  const filasRef = useRef<(HTMLLIElement | null)[]>([]);
  const activaSegura = Math.min(activa, Math.max(0, pendientes.length - 1));

  /** El foco está en la lista, o en ninguna parte (página recién abierta): ahí las flechas son de la lista. */
  function enLista() {
    const el = document.activeElement;
    return !el || el === document.body || filasRef.current.some((f) => f?.contains(el));
  }
  function mover(delta: number) {
    if (pendientes.length === 0 || !enLista()) return false;
    const dentro = filasRef.current.some((f) => f?.contains(document.activeElement));
    // La primera flecha entra a la lista; en los extremos la tecla vuelve a desplazar la página.
    const i = dentro ? activaSegura + delta : activaSegura;
    if (i < 0 || i >= pendientes.length) return false;
    setActiva(i);
    filasRef.current[i]?.focus();
  }
  useAtajos({
    arrowdown: () => mover(1),
    arrowup: () => mover(-1),
    enter: () => {
      const fila = filasRef.current[activaSegura];
      const item = pendientes[activaSegura];
      if (!item || !fila || document.activeElement !== fila) return false;
      resolver(item, fila.querySelector("button"));
    },
  });

  // --- Textos de cabecera --------------------------------------------------------------------------
  const nombre = user?.displayName.split(" ")[0] ?? "";
  const facturado = estadoFacturado(estadosProyecto);
  const pmFiltro = alcance === "mios" && user ? `&pm=${user.id}` : "";
  const porCobrarTexto = Object.entries(ind.porCobrar).map(([m, v]) => formatMoney(v, m)).join(" · ");
  const cargando = proyectos === null && !error;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="mb-5">
          <div className="mb-1 font-mono text-[11px] uppercase tracking-widest text-text-3">{t.eyebrow(fechaLarga.format(hoy))}</div>
          <h1 className={styles.h1}>
            {t.saludo(hoy.getHours())}
            {nombre ? `, ${nombre}` : ""}
          </h1>
        </div>
        <div role="radiogroup" aria-label={t.alcanceAyuda} className="mb-5 inline-flex rounded-[var(--radius-lg)] border border-border bg-gray-light p-0.5">
          {(["mios", "equipo"] as const).map((a) => (
            <button
              key={a}
              type="button"
              role="radio"
              aria-checked={alcance === a}
              onClick={() => cambiarAlcance(a)}
              className={`rounded-[3px] px-3 py-1.5 text-[13px] font-medium transition-colors ${alcance === a ? "bg-surface text-text shadow-sm" : "text-text-2 hover:text-text"}`}
            >
              {a === "mios" ? t.alcanceMios : t.alcanceEquipo}
            </button>
          ))}
        </div>
      </div>

      {error && !proyectos ? (
        <EmptyState icon={AlertTriangle} title={error} tone="danger" action={{ label: "Reintentar", onClick: () => void cargar() }} />
      ) : (
        <>
          <div className={`mb-4 ${styles.kpis}`}>
            <Kpi
              etiqueta={t.kpiSemana}
              valor={cargando ? "—" : ind.semana.length}
              detalle={ind.semana[0] ? t.kpiProximo(`${fechaDe(ind.semana[0], fechaCorta)} · ${ind.semana[0].nombre}`) : t.kpiNinguno}
              href={`/proyectos?alerta=proximos7&vista=table${pmFiltro}`}
            />
            <Kpi
              etiqueta={t.kpiSinProveedor}
              valor={cargando ? "—" : ind.sinProveedor.length}
              enCero={ind.sinProveedor.length === 0}
              detalle={ind.sinProveedor.slice(0, 2).map((p) => p.nombre).join(", ") || " "}
              color="var(--red)"
              href={`/proyectos?alerta=sinProveedor&vista=table${pmFiltro}`}
            />
            <Kpi
              etiqueta={t.kpiSinPm}
              valor={cargando ? "—" : ind.sinPm.length}
              enCero={ind.sinPm.length === 0}
              detalle={ind.sinPm.slice(0, 2).map((p) => p.nombre).join(", ") || " "}
              color="var(--red)"
              href="/proyectos?alerta=sinPm&vista=table"
            />
            <Kpi
              etiqueta={t.kpiFacturadoSinPago}
              valor={cargando ? "—" : porCobrarTexto || ind.facturadoSinPago.length}
              enCero={ind.facturadoSinPago.length === 0}
              detalle={porCobrarTexto || ind.facturadoSinPago.length === 0 ? t.kpiProyectos(ind.facturadoSinPago.length) : t.kpiSinValor}
              color="var(--amber)"
              href={facturado ? `/proyectos?estado=${facturado.id}&vista=table${pmFiltro}` : "/proyectos?vista=table"}
            />
          </div>

          <div className="grid grid-cols-1 gap-3.5 min-[1001px]:grid-cols-[1.6fr_1fr]">
            <section aria-labelledby="para-resolver" className="flex min-h-[320px] flex-col overflow-hidden rounded-[var(--radius-lg)] border border-border bg-surface">
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3.5">
                <h2 id="para-resolver" className="flex items-center gap-2 text-[15px] font-semibold">
                  {t.paraResolver}
                  {!cargando && pendientes.length > 0 && (
                    <span className="rounded-[20px] bg-success-light px-2 py-[2px] text-[11.5px] font-semibold text-success">{pendientes.length}</span>
                  )}
                </h2>
                <span className="text-[12px] text-text-3 max-[1000px]:hidden [@media(hover:none)]:hidden">{t.paraResolverAyuda}</span>
              </div>
              {cargando ? (
                <div className="px-4 py-6 text-[13px] text-text-3">{textos.comun.cargando}</div>
              ) : pendientes.length === 0 ? (
                <div className="px-4 py-10 text-center text-[13px] text-text-2">{t.paraResolverVacio}</div>
              ) : (
                <ul className="max-h-[560px] flex-1 overflow-y-auto">
                  {pendientes.map((item, i) => (
                    <FilaPendiente
                      key={item.clave}
                      item={item}
                      activa={i === activaSegura}
                      filaRef={(el) => {
                        filasRef.current[i] = el;
                      }}
                      onFocus={() => setActiva(i)}
                      cliente={item.proyecto ? clienteNombre(item.proyecto.clienteId) : undefined}
                      estado={item.proyecto ? estadoNombre(item.proyecto.estadoId) : ""}
                      puedeAsignarPm={esAdmin}
                      onResolver={(ancla) => resolver(item, ancla)}
                    />
                  ))}
                </ul>
              )}
            </section>

            <div className="flex min-h-0 flex-col gap-3.5">
              <section aria-labelledby="proximos-eventos" className="flex-1 overflow-hidden rounded-[var(--radius-lg)] border border-border bg-surface">
                <div className="flex items-center justify-between px-4 py-3.5">
                  <h2 id="proximos-eventos" className="text-[15px] font-semibold">
                    {t.proximosEventos}
                  </h2>
                  <Link href="/proyectos?vista=table" className="text-[12px] text-text-2 underline-offset-2 hover:text-text hover:underline">
                    {t.verTodos}
                  </Link>
                </div>
                {eventos.length === 0 ? (
                  <div className="px-4 pb-5 text-[13px] text-text-3">{cargando ? textos.comun.cargando : t.proximosVacio}</div>
                ) : (
                  <ul>
                    {eventos.map((p) => {
                      const falta = p.proveedorIds.length === 0 ? t.faltaProveedor : !p.gerenteId ? t.faltaPm : null;
                      const st = statusColor(PROJECT_STATUS_COLORS, estadoNombre(p.estadoId));
                      return (
                        <li key={p.id} className="border-t border-divider">
                          <Link href={`/proyectos?open=${p.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-soft">
                            <span className="w-10 flex-shrink-0 text-center">
                              <span className="block font-mono text-[10px] uppercase text-text-3">{fechaDe(p, mesCorto)}</span>
                              <span className="block text-[18px] font-bold leading-none">{new Date(diaEvento(p) ?? 0).getDate()}</span>
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[13px] font-semibold">{p.nombre}</span>
                              <span className="block truncate text-[12px] text-text-3">{[clienteNombre(p.clienteId), p.ciudad].filter(Boolean).join(" · ") || estadoNombre(p.estadoId)}</span>
                            </span>
                            {falta ? (
                              <span className="flex-shrink-0 rounded-[20px] bg-red-light px-2 py-[3px] text-[11px] font-medium text-red">{falta}</span>
                            ) : (
                              <span className="flex-shrink-0 rounded-[20px] px-2 py-[3px] text-[11px] font-medium" style={{ background: st.bg, color: st.c }}>
                                {estadoNombre(p.estadoId) || t.listo}
                              </span>
                            )}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </div>
          </div>
        </>
      )}

      <MenuRapido
        abierto={menu?.tipo === "proveedor"}
        ancla={menu?.ancla ?? null}
        titulo={textos.proyectos.agregarProveedor(1)}
        buscable
        opciones={proveedores.map((p) => ({ value: p.id, label: p.nombre }))}
        onCerrar={() => setMenu(null)}
        onElegir={(provId) => {
          const p = menu?.proyecto;
          const prov = proveedores.find((x) => x.id === provId);
          if (p && prov) void cambiar([p], (x) => ({ proveedorIds: [...new Set([...x.proveedorIds, provId])] }), () => t.proveedorAsignado(prov.nombre, p.nombre));
        }}
      />
      <MenuRapido
        abierto={menu?.tipo === "pm"}
        ancla={menu?.ancla ?? null}
        titulo={textos.proyectos.asignarPm(1)}
        buscable
        opciones={equipo.map((u) => ({ value: u.id, label: `${u.nombre} ${u.apellido}`.trim() }))}
        onCerrar={() => setMenu(null)}
        onElegir={(id) => {
          const p = menu?.proyecto;
          const u = equipo.find((x) => x.id === id);
          if (p && u) void cambiar([p], () => ({ gerenteId: id }), () => t.pmAsignado(`${u.nombre} ${u.apellido}`.trim(), p.nombre));
        }}
      />
    </div>
  );
}

/** Indicador que lleva a la lista de Proyectos ya filtrada. En cero no usa su color: el rojo parecía una alerta. */
function Kpi({ etiqueta, valor, detalle, color, enCero = false, href }: { etiqueta: string; valor: React.ReactNode; detalle: string; color?: string; enCero?: boolean; href: string }) {
  return (
    <Link
      href={href}
      aria-label={`${etiqueta}: ${valor}. ${textos.inicio.kpiVerLista(etiqueta)}`}
      className="flex min-h-[96px] flex-col gap-1 rounded-[var(--radius-lg)] border border-border bg-surface px-4 py-3.5 shadow-[0_1px_3px_rgba(12,12,12,.04)] transition-[border-color,box-shadow] hover:border-text hover:shadow-[0_2px_10px_rgba(12,12,12,.07)]"
    >
      <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-text-3">{etiqueta}</span>
      <span className="truncate text-[28px] font-semibold leading-tight tracking-[-0.03em]" style={color && !enCero ? { color } : undefined}>
        {valor}
      </span>
      <span className="truncate text-[12px] text-text-3">{detalle}</span>
    </Link>
  );
}

function FilaPendiente({
  item,
  activa,
  filaRef,
  onFocus,
  cliente,
  estado,
  puedeAsignarPm,
  onResolver,
}: {
  item: Pendiente;
  activa: boolean;
  filaRef: (el: HTMLLIElement | null) => void;
  onFocus: () => void;
  cliente?: string;
  estado: string;
  puedeAsignarPm: boolean;
  onResolver: (ancla: HTMLElement | null) => void;
}) {
  const p = item.proyecto;
  const titulo =
    item.tipo === "solicitud"
      ? t.solicitud(item.solicitud?.entidadNombre ?? item.solicitud?.tipoEntidad ?? "")
      : item.tipo === "sinProveedor"
        ? t.sinProveedor(p!.nombre)
        : item.tipo === "sinPm"
          ? t.sinPm(p!.nombre)
          : item.tipo === "sinFecha"
            ? t.sinFecha(p!.nombre)
            : t.facturadoSinPago(p!.nombre);
  const fecha = p ? (diaEvento(p) !== null ? t.eventoEl(fechaDe(p, fechaCorta)) : t.sinFechaEvento) : "";
  const detalle =
    item.tipo === "solicitud" ? t.solicitudDetalle : item.tipo === "pago" ? [cliente, formatMoney(p!.valor, p!.moneda)].filter(Boolean).join(" · ") : [cliente, fecha || estado].filter(Boolean).join(" · ");
  const etiqueta = item.tipo === "sinPm" && !puedeAsignarPm ? t.accionAbrir : ACCION[item.tipo];

  return (
    <li
      ref={filaRef}
      tabIndex={activa ? 0 : -1}
      onFocus={onFocus}
      aria-label={`${titulo}. ${detalle}`}
      className={`flex items-center gap-3 border-t border-divider px-4 py-2.5 outline-none focus-visible:shadow-[inset_3px_0_0_var(--green),inset_0_0_0_2px_var(--text)] ${activa ? "bg-soft shadow-[inset_3px_0_0_var(--green)]" : ""}`}
    >
      <span className="h-2 w-2 flex-shrink-0 rounded-full" style={{ background: item.urgencia === "alta" ? "var(--red)" : item.urgencia === "media" ? "var(--amber)" : "var(--blue)" }} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13.5px] font-semibold">{titulo}</span>
        <span className="block truncate text-[12px] text-text-3">{detalle}</span>
      </span>
      <button
        type="button"
        tabIndex={activa ? 0 : -1}
        onClick={(e) => onResolver(e.currentTarget)}
        className={`inline-flex h-7 flex-shrink-0 items-center gap-2 rounded-[var(--radius-md)] border bg-surface px-2.5 text-[12px] font-semibold transition-colors hover:border-text ${activa ? "border-success text-success" : "border-border"}`}
      >
        {etiqueta}
      </button>
    </li>
  );
}
