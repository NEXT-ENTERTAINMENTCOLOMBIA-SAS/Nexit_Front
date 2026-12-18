"use client";

import { useRef, useState } from "react";
import { Pencil } from "lucide-react";
import { DeleteOrRequestButton } from "@/components/ui/DeleteAction";
import { MenuRapido, type OpcionMenu } from "@/components/ui/MenuRapido";
import { BarraSeleccion, BotonBarra, BotonEstado, CasillaSeleccion } from "@/components/ui/SeleccionRapida";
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

type Menu = { tipo: "estado" | "pm" | "proveedor"; ids: string[]; ancla: HTMLElement | null; foco?: HTMLElement | null };

/**
 * Tabla de proyectos con edición sin abrir el registro (2026-12-17, aprobado por Alicia):
 * - Flechas arriba y abajo para moverse por las filas, Enter abre la ficha.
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

  /** Devuelve false cuando la flecha no es de la tabla: foco en otro control, o ya en el extremo (la página se desplaza). */
  function mover(delta: number) {
    const foco = document.activeElement;
    const dentro = filas.current.some((f) => f?.contains(foco));
    if (proyectos.length === 0 || (!dentro && foco && foco !== document.body)) return false;
    const n = dentro ? i + delta : i;
    if (n < 0 || n >= proyectos.length) return false;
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
    // Abierto con su tecla, al cerrar el foco vuelve a la fila para seguir con las flechas y Enter.
    setMenu({ tipo, ids: objetivo.map((p) => p.id), ancla: ancla ?? anclaPorDefecto ?? null, foco: ancla ? undefined : seleccionados.length > 0 ? undefined : fila });
  }

  useAtajos({
    arrowdown: () => mover(1),
    arrowup: () => mover(-1),
    enter: () => {
      if (document.activeElement !== filas.current[i] || !proyectos[i]) return false;
      onOpen(proyectos[i]);
    },
    s: () => abrir("estado"),
    p: () => abrir("pm"),
    v: () => abrir("proveedor"),
    x: () => {
      if (proyectos[i]) alternar(proyectos[i].id);
    },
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
                  <CasillaSeleccion marcada={marcado} onCambiar={() => alternar(p.id)} etiqueta={t.seleccionar(p.nombre)} />
                </Td>
                <Td className="font-medium">
                  <span className="block max-w-[280px] truncate" title={p.nombre}>
                    {p.nombre || "(Sin nombre)"}
                  </span>
                </Td>
                <Td className="text-text-2">{clienteNombre(p.clienteId) || "Sin cliente"}</Td>
                <Td className="text-text-2">{fmtDateShort(p.fechaEvento?.slice(0, 10)) || "—"}</Td>
                <Td>
                  <BotonEstado etiqueta={nombreEstado} color={st} atajo="S" onAbrir={(ancla) => abrirDesdeCelda("estado", idx, p, ancla)} />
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

      <BarraSeleccion ref={barraRef} cuantos={seleccionados.length} onQuitar={() => setSeleccion(new Set())}>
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
      </BarraSeleccion>

      <MenuRapido
        abierto={!!menu}
        ancla={menu?.ancla ?? null}
        titulo={menu?.tipo === "estado" ? t.cambiarEstado(objetivo.length) : menu?.tipo === "pm" ? t.asignarPm(objetivo.length) : t.agregarProveedor(objetivo.length)}
        opciones={menu?.tipo === "estado" ? opcionesEstado : menu?.tipo === "pm" ? opcionesPm : opcionesProveedor}
        buscable={menu?.tipo !== "estado"}
        devolverFoco={menu?.foco}
        onElegir={elegir}
        onCerrar={() => setMenu(null)}
      />
    </>
  );
}
