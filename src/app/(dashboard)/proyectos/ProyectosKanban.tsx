"use client";

import { useState } from "react";
import { Calendar, MoreHorizontal } from "lucide-react";
import { MenuRapido } from "@/components/ui/MenuRapido";
import { useAtajosStore } from "@/hooks/use-atajos";
import { PROJECT_STATUS_COLORS, statusColor } from "@/lib/constants";
import { fmtDateShort } from "@/lib/format";
import { textos } from "@/lib/textos";
import type { EstadoProyecto, Proyecto } from "@/types/api";

/**
 * Tablero por estado (2026-10-05): una columna por estado del proyecto. Arrastrar una tarjeta a otra
 * columna cambia su estado. Desde 2026-12-17 también sin arrastrar: el botón ⋯ de cada tarjeta, o la
 * tecla M con la tarjeta enfocada, abre «Mover a…» con los estados numerados (sirve con teclado y en
 * pantallas táctiles, donde arrastrar no funcionaba). Muestra los proyectos de la consulta actual (hasta 200), así que los
 * filtros de arriba también acotan el tablero.
 */
export function ProyectosKanban({
  proyectos,
  estados,
  clienteNombre,
  pmNombre,
  onOpen,
  onMover,
}: {
  proyectos: Proyecto[];
  estados: EstadoProyecto[];
  clienteNombre: (id?: string | null) => string | undefined;
  pmNombre: (id?: string | null) => string | undefined;
  onOpen: (p: Proyecto) => void;
  onMover: (p: Proyecto, estadoId: string) => void;
}) {
  const [arrastrando, setArrastrando] = useState<string | null>(null);
  const [encima, setEncima] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ proyecto: Proyecto; ancla: HTMLElement | null } | null>(null);
  const atajosActivos = useAtajosStore((s) => s.activos);

  return (
    <>
    <p className="sr-only">{textos.proyectos.ayudaTablero}</p>
    <div className="flex gap-3 overflow-x-auto pb-3" role="list" aria-label="Tablero de proyectos por estado">
      {estados.map((estado) => {
        const items = proyectos.filter((p) => p.estadoId === estado.id);
        const st = statusColor(PROJECT_STATUS_COLORS, estado.nombre);
        return (
          <section
            key={estado.id}
            role="listitem"
            onDragOver={(e) => {
              e.preventDefault();
              setEncima(estado.id);
            }}
            onDragLeave={() => setEncima((v) => (v === estado.id ? null : v))}
            onDrop={(e) => {
              e.preventDefault();
              setEncima(null);
              const p = proyectos.find((x) => x.id === e.dataTransfer.getData("text/plain"));
              if (p && p.estadoId !== estado.id) onMover(p, estado.id);
            }}
            className={`flex w-[270px] flex-shrink-0 flex-col rounded-[var(--radius-lg)] border bg-soft ${encima === estado.id ? "border-text" : "border-border"}`}
          >
            <header className="flex items-center gap-2 border-b border-divider px-3 py-2.5">
              <span className="h-2 w-2 flex-shrink-0 rounded-full" style={{ background: st.c }} aria-hidden />
              <h3 className="min-w-0 flex-1 truncate text-[12.5px] font-semibold">{estado.nombre}</h3>
              <span className="font-mono text-[11px] text-text-3">{items.length}</span>
            </header>
            <div className="flex max-h-[62vh] min-h-[72px] flex-col gap-2 overflow-y-auto p-2">
              {items.length === 0 && <div className="px-1 py-3 text-center text-[12px] text-text-3">Sin proyectos</div>}
              {items.map((p) => (
                <article
                  key={p.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData("text/plain", p.id);
                    e.dataTransfer.effectAllowed = "move";
                    setArrastrando(p.id);
                  }}
                  onDragEnd={() => setArrastrando(null)}
                  onClick={() => onOpen(p)}
                  tabIndex={0}
                  aria-label={p.nombre}
                  aria-keyshortcuts="M"
                  onKeyDown={(e) => {
                    if (e.target !== e.currentTarget) return;
                    if (e.key === "Enter") onOpen(p);
                    if (atajosActivos && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === "m") {
                      e.preventDefault();
                      setMenu({ proyecto: p, ancla: e.currentTarget.querySelector<HTMLElement>("[data-mover]") ?? e.currentTarget });
                    }
                  }}
                  className={`group cursor-grab rounded-[var(--radius-md)] border border-border bg-surface p-2.5 outline-offset-2 transition-shadow hover:shadow-[0_2px_10px_rgba(12,12,12,.08)] active:cursor-grabbing ${arrastrando === p.id ? "opacity-40" : ""}`}
                >
                  <div className="flex items-start gap-1.5">
                    <div className="min-w-0 flex-1 truncate text-[13px] font-medium">{p.nombre || "(Sin nombre)"}</div>
                    <button
                      type="button"
                      data-mover
                      aria-label={textos.proyectos.moverAProyecto(p.nombre)}
                      title={`${textos.proyectos.moverA} (M)`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenu({ proyecto: p, ancla: e.currentTarget });
                      }}
                      className="-mr-1 -mt-0.5 flex h-6 w-6 flex-shrink-0 cursor-pointer items-center justify-center rounded-[3px] text-text-3 hover:bg-gray-light hover:text-text"
                    >
                      <MoreHorizontal size={15} strokeWidth={2} />
                    </button>
                  </div>
                  <div className="mt-0.5 truncate text-[11.5px] text-text-3">{clienteNombre(p.clienteId) || "Sin cliente"}</div>
                  <div className="mt-2 flex items-center gap-1.5 text-[11.5px] text-text-2">
                    <Calendar size={12} strokeWidth={1.8} className="flex-shrink-0 text-text-3" />
                    <span className="truncate">{fmtDateShort(p.fechaEvento?.slice(0, 10)) || "Sin fecha"}</span>
                    <span className="ml-auto truncate text-text-3">{pmNombre(p.gerenteId) ?? "Sin PM"}</span>
                  </div>
                </article>
              ))}
            </div>
          </section>
        );
      })}
    </div>
    <MenuRapido
      abierto={!!menu}
      ancla={menu?.ancla ?? null}
      titulo={menu ? textos.proyectos.moverAProyecto(menu.proyecto.nombre) : textos.proyectos.moverA}
      opciones={estados.map((e) => ({ value: e.id, label: e.nombre, color: statusColor(PROJECT_STATUS_COLORS, e.nombre), actual: menu?.proyecto.estadoId === e.id }))}
      onElegir={(estadoId) => {
        if (menu && menu.proyecto.estadoId !== estadoId) onMover(menu.proyecto, estadoId);
      }}
      onCerrar={() => setMenu(null)}
    />
    </>
  );
}
