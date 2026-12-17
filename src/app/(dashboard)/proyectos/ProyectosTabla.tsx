"use client";

import { useRef, useState } from "react";
import { ChevronDown, Pencil, X } from "lucide-react";
import { DeleteOrRequestButton } from "@/components/ui/DeleteAction";
import { MenuRapido, type OpcionMenu } from "@/components/ui/MenuRapido";
import { RowAction, Table, Td, Th, Thead, Tr } from "@/components/ui/Table";
import { useAtajos } from "@/hooks/use-atajos";
import { PROJECT_STATUS_COLORS, statusColor } from "@/lib/constants";
import { fmtDateShort } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { textos } from "@/lib/textos";
import type { EstadoProyecto, Proveedor, Proyecto, ProyectoInput, UsuarioEquipo } from "@/types/api";

const t = textos.proyectos;

/** Miembro del equipo cuyo rol suena a "ejecutivo" (ver ProjectCard.tsx). */
export function ejecutivoDe(project: Proyecto): string {
  return project.equipo.find((m) => m.rol?.toLowerCase().includes("ejecutivo"))?.nombre ?? "—";
}

export type CambiarProyectos = (proyectos: Proyecto[], cambiosDe: (p: Proyecto) => Partial<ProyectoInput>, mensaje: (n: number) => string) => unknown;

type Menu = { tipo: "estado" | "pm" | "proveedor"; ids: string[]; ancla: HTMLElement | null };

/**
 * Tabla de proyectos con edición sin abrir el registro (2026-12-17, aprobado por Alicia):
 * - J/K para moverse por las filas, Enter abre la ficha.
 * - Estado: clic en la píldora o S → menú con números.
 * - Project Manager (P, solo administradores: el back rechaza a los demás) y proveedor (V).
 * - X o la casilla seleccionan varias filas; la barra de abajo aplica estado, PM o proveedor a todas.
 * Todas las columnas de antes siguen ahí; «Ejecutivo» pasó a «Project Manager» (el PM del proyecto),
 * y el ejecutivo del equipo, si lo hay, se muestra debajo para no perder ese dato.
 */
export function ProyectosTabla({
  proyectos,
  estados,
  clienteNombre,
  pmNombre,
  proveedores,
  equipo,
  puedeAsignarPm,
  onOpen,
  onEdit,
  onDelete,
  onCambiar,
}: {
  proyectos: Proyecto[];
  estados: EstadoProyecto[];
  clienteNombre: (id?: string | null) => string | undefined;
  pmNombre: (id?: string | null) => string | undefined;
  proveedores: Proveedor[];
  equipo: UsuarioEquipo[];
  puedeAsignarPm: boolean;
  onOpen: (p: Proyecto) => void;
  onEdit: (p: Proyecto) => void;
  onDelete: (id: string) => void;
  onCambiar: CambiarProyectos;
}) {
  const [activa, setActiva] = useState(0);
  const [seleccion, setSeleccion] = useState<Set<string>>(new Set());
  const [menu, setMenu] = useState<Menu | null>(null);
  const filas = useRef<(HTMLTableRowElement | null)[]>([]);
  const barraRef = useRef<HTMLDivElement>(null);

  const i = Math.min(activa, Math.max(0, proyectos.length - 1));
  const seleccionados = proyectos.filter((p) => seleccion.has(p.id));
  const estadoNombre = (id: string) => estados.find((e) => e.id === id)?.nombre ?? "—";

  function mover(delta: number) {
    if (proyectos.length === 0) return;
    const n = Math.max(0, Math.min(proyectos.length - 1, i + delta));
    setActiva(n);
    filas.current[n]?.focus();
  }
  function alternar(id: string) {
    setSeleccion((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }
  /** Con selección, el menú actúa sobre los seleccionados; si no, sobre la fila activa. */
  function abrir(tipo: Menu["tipo"], ancla?: HTMLElement | null) {
    if (tipo === "pm" && !puedeAsignarPm) return;
    const objetivo = seleccionados.length > 0 ? seleccionados : proyectos[i] ? [proyectos[i]] : [];
    if (objetivo.length === 0) return;
    const fila = filas.current[i];
    const anclaPorDefecto = seleccionados.length > 0 ? barraRef.current : (fila?.querySelector<HTMLElement>(`[data-celda="${tipo}"]`) ?? fila);
    setMenu({ tipo, ids: objetivo.map((p) => p.id), ancla: ancla ?? anclaPorDefecto ?? null });
  }

  useAtajos({
    j: () => mover(1),
    k: () => mover(-1),
    enter: () => proyectos[i] && onOpen(proyectos[i]),
    s: () => abrir("estado"),
    p: () => abrir("pm"),
    v: () => abrir("proveedor"),
    x: () => proyectos[i] && alternar(proyectos[i].id),
    escape: () => setSeleccion(new Set()),
  });

  const objetivo = menu ? proyectos.filter((p) => menu.ids.includes(p.id)) : [];
  const unico = objetivo.length === 1 ? objetivo[0] : null;

  const opcionesEstado: OpcionMenu[] = estados.map((e) => ({ value: e.id, label: e.nombre, color: statusColor(PROJECT_STATUS_COLORS, e.nombre), actual: unico?.estadoId === e.id }));
  const opcionesPm: OpcionMenu[] = equipo.map((u) => ({ value: u.id, label: `${u.nombre} ${u.apellido}`.trim(), actual: unico?.gerenteId === u.id }));
  const opcionesProveedor: OpcionMenu[] = proveedores.map((p) => ({ value: p.id, label: p.nombre, actual: unico?.proveedorIds.includes(p.id) }));

  function elegir(value: string) {
    if (!menu || objetivo.length === 0) return;
    if (menu.tipo === "estado") {
      const nombre = estadoNombre(value);
      const aCambiar = objetivo.filter((p) => p.estadoId !== value);
      if (aCambiar.length) void onCambiar(aCambiar, () => ({ estadoId: value }), (n) => (n === 1 ? t.estadoCambiado(aCambiar[0].nombre, nombre) : t.estadosCambiados(n, nombre)));
    } else if (menu.tipo === "pm") {
      const u = equipo.find((x) => x.id === value);
      const nombre = u ? `${u.nombre} ${u.apellido}`.trim() : "";
      void onCambiar(objetivo, () => ({ gerenteId: value }), (n) => t.pmCambiado(n, nombre));
    } else {
      const prov = proveedores.find((x) => x.id === value)?.nombre ?? "";
      const aCambiar = objetivo.filter((p) => !p.proveedorIds.includes(value));
      if (aCambiar.length) void onCambiar(aCambiar, (p) => ({ proveedorIds: [...p.proveedorIds, value] }), (n) => t.proveedorAgregado(n, prov));
    }
  }

  const todos = proyectos.length > 0 && proyectos.every((p) => seleccion.has(p.id));

  function abrirDesdeCelda(tipo: Menu["tipo"], idx: number, p: Proyecto, ancla: HTMLElement) {
    setActiva(idx);
    setMenu({ tipo, ids: [p.id], ancla });
  }

  return (
    <>
      <p className="sr-only">{t.ayudaTabla}</p>
      <Table>
        <Thead>
          <Th className="w-10 !pr-0">
            <input
              type="checkbox"
              checked={todos}
              onChange={() => setSeleccion(todos ? new Set() : new Set(proyectos.map((p) => p.id)))}
              aria-label={t.seleccionarTodos}
              className="h-[15px] w-[15px] cursor-pointer accent-[var(--text)]"
            />
          </Th>
          <Th>Proyecto</Th>
          <Th>Cliente</Th>
          <Th>Fecha</Th>
          <Th>Estado</Th>
          <Th>Valor</Th>
          <Th>{t.columnaPm}</Th>
          <Th className="text-right">Acciones</Th>
        </Thead>
        <tbody>
          {proyectos.map((p, idx) => {
            const nombreEstado = estadoNombre(p.estadoId);
            const st = statusColor(PROJECT_STATUS_COLORS, nombreEstado);
            const pm = pmNombre(p.gerenteId);
            const ejecutivo = ejecutivoDe(p);
            const marcado = seleccion.has(p.id);
            return (
              <Tr
                key={p.id}
                onClick={() => onOpen(p)}
                activa={idx === i}
                seleccionada={marcado}
                filaRef={(el) => {
                  filas.current[idx] = el;
                }}
                tabIndex={idx === i ? 0 : -1}
                onFocus={(e) => e.target === e.currentTarget && setActiva(idx)}
                aria-label={p.nombre}
              >
                <Td className="w-10 !pr-0">
                  <input
                    type="checkbox"
                    checked={marcado}
                    onClick={(e) => e.stopPropagation()}
                    onChange={() => alternar(p.id)}
                    aria-label={t.seleccionar(p.nombre)}
                    aria-keyshortcuts="X"
                    className="h-[15px] w-[15px] cursor-pointer accent-[var(--text)]"
                  />
                </Td>
                <Td className="font-medium">
                  <span className="block max-w-[280px] truncate" title={p.nombre}>
                    {p.nombre || "(Sin nombre)"}
                  </span>
                </Td>
                <Td className="text-text-2">{clienteNombre(p.clienteId) || "Sin cliente"}</Td>
                <Td className="text-text-2">{fmtDateShort(p.fechaEvento?.slice(0, 10)) || "—"}</Td>
                <Td>
                  <button
                    type="button"
                    data-celda="estado"
                    aria-keyshortcuts="S"
                    aria-haspopup="dialog"
                    aria-label={textos.estado.cambiar(nombreEstado)}
                    onClick={(e) => {
                      e.stopPropagation();
                      abrirDesdeCelda("estado", idx, p, e.currentTarget);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-[20px] py-[3px] pl-[9px] pr-[6px] text-[11px] font-medium outline-offset-2 transition-[filter] hover:brightness-95"
                    style={{ background: st.bg, color: st.c }}
                  >
                    {nombreEstado}
                    <ChevronDown size={11} strokeWidth={2.2} aria-hidden />
                  </button>
                </Td>
                <Td className="text-text-2">{formatMoney(p.valor, p.moneda)}</Td>
                <Td className="text-text-2">
                  {puedeAsignarPm ? (
                    <button
                      type="button"
                      data-celda="pm"
                      aria-keyshortcuts="P"
                      aria-haspopup="dialog"
                      aria-label={pm ? `${t.columnaPm}: ${pm}. ${t.asignarPm(1)}` : t.asignarPm(1)}
                      onClick={(e) => {
                        e.stopPropagation();
                        abrirDesdeCelda("pm", idx, p, e.currentTarget);
                      }}
                      className={
                        pm
                          ? "block max-w-[180px] cursor-pointer truncate rounded-[3px] text-left hover:text-text hover:underline"
                          : "inline-flex h-6 cursor-pointer items-center gap-1.5 rounded-[var(--radius-md)] border border-dashed border-border-strong bg-surface px-2 text-[12px] text-text-2 hover:border-text hover:text-text"
                      }
                    >
                      {pm ?? (
                        <>
                          {textos.comun.asignar}
                          <kbd className="font-mono text-[10px] text-text-3">P</kbd>
                        </>
                      )}
                    </button>
                  ) : (
                    <span className="block max-w-[180px] truncate">{pm ?? "—"}</span>
                  )}
                  {ejecutivo !== "—" && <span className="mt-0.5 block max-w-[180px] truncate text-[11.5px] text-text-3">{t.ejecutivo(ejecutivo)}</span>}
                </Td>
                <Td>
                  <div className="flex justify-end gap-1.5">
                    <RowAction
                      label="Editar este proyecto"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEdit(p);
                      }}
                    >
                      <Pencil size={14} strokeWidth={1.8} />
                    </RowAction>
                    <DeleteOrRequestButton compact tipoEntidad="proyecto" entidadId={p.id} nombre={p.nombre} onDelete={() => onDelete(p.id)} />
                  </div>
                </Td>
              </Tr>
            );
          })}
        </tbody>
      </Table>

      {seleccionados.length > 0 && (
        <div
          ref={barraRef}
          role="toolbar"
          aria-label={textos.comun.seleccionados(seleccionados.length)}
          className="sticky bottom-[84px] z-20 mx-auto flex w-fit max-w-full flex-wrap items-center gap-1.5 rounded-[6px] bg-ink px-3 py-2 text-[13px] text-[#f2f0ea] shadow-[0_14px_34px_rgba(12,12,12,.3)] min-[1001px]:bottom-4"
        >
          <b className="mr-1.5 text-green">{textos.comun.seleccionados(seleccionados.length)}</b>
          <BotonBarra tecla="S" onClick={() => abrir("estado", barraRef.current)}>
            Estado
          </BotonBarra>
          {puedeAsignarPm && (
            <BotonBarra tecla="P" onClick={() => abrir("pm", barraRef.current)}>
              Project Manager
            </BotonBarra>
          )}
          <BotonBarra tecla="V" onClick={() => abrir("proveedor", barraRef.current)}>
            Proveedor
          </BotonBarra>
          <BotonBarra tecla="Esc" onClick={() => setSeleccion(new Set())}>
            <X size={13} strokeWidth={2} aria-hidden />
            {textos.comun.quitarSeleccion}
          </BotonBarra>
        </div>
      )}

      <MenuRapido
        abierto={!!menu}
        ancla={menu?.ancla ?? null}
        titulo={menu?.tipo === "estado" ? t.cambiarEstado(objetivo.length) : menu?.tipo === "pm" ? t.asignarPm(objetivo.length) : t.agregarProveedor(objetivo.length)}
        opciones={menu?.tipo === "estado" ? opcionesEstado : menu?.tipo === "pm" ? opcionesPm : opcionesProveedor}
        buscable={menu?.tipo !== "estado"}
        onElegir={elegir}
        onCerrar={() => setMenu(null)}
      />
    </>
  );
}

function BotonBarra({ tecla, onClick, children }: { tecla: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-keyshortcuts={tecla === "Esc" ? "Escape" : tecla} className="inline-flex h-8 items-center gap-1.5 rounded-[4px] px-2.5 font-medium hover:bg-white/10">
      {children}
      <kbd className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[3px] border border-[#45433d] px-1 font-mono text-[10.5px] text-[#c2bfb6]">{tecla}</kbd>
    </button>
  );
}
