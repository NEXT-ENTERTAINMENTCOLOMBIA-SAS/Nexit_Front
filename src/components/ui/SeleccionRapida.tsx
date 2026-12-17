"use client";

import { forwardRef, type ReactNode } from "react";
import { ChevronDown, X } from "lucide-react";
import { textos } from "@/lib/textos";

/**
 * Piezas de las «vistas rápidas» (2026-12-17) compartidas por Proyectos, Clientes y Proveedores:
 * - `BotonEstado`: la píldora de estado de siempre, ahora pulsable para cambiarlo sin abrir el registro.
 * - `BarraSeleccion`: la barra oscura de abajo cuando hay varias filas o tarjetas seleccionadas.
 */

/** Enter/Espacio sobre un control dentro de una tarjeta clicable no debe abrir también la tarjeta. */
function detenerActivacion(e: React.KeyboardEvent) {
  if (e.key === "Enter" || e.key === " ") e.stopPropagation();
}

export function BotonEstado({
  etiqueta,
  color,
  onAbrir,
  atajo,
}: {
  etiqueta: string;
  color: { bg: string; c: string };
  onAbrir: (ancla: HTMLElement) => void;
  /** Tecla que hace lo mismo (se anuncia a lectores de pantalla). */
  atajo?: string;
}) {
  return (
    <button
      type="button"
      data-celda="estado"
      aria-haspopup="dialog"
      aria-keyshortcuts={atajo}
      aria-label={textos.estado.cambiar(etiqueta)}
      onClick={(e) => {
        e.stopPropagation();
        onAbrir(e.currentTarget);
      }}
      onKeyDown={detenerActivacion}
      className="inline-flex cursor-pointer items-center gap-1 rounded-[20px] py-[3px] pl-[9px] pr-[6px] text-[11px] font-medium outline-offset-2 transition-[filter] hover:brightness-95"
      style={{ background: color.bg, color: color.c }}
    >
      {etiqueta}
      <ChevronDown size={11} strokeWidth={2.2} aria-hidden />
    </button>
  );
}

export const BarraSeleccion = forwardRef<HTMLDivElement, { cuantos: number; onQuitar: () => void; children: ReactNode }>(function BarraSeleccion({ cuantos, onQuitar, children }, ref) {
  if (cuantos === 0) return null;
  return (
    <div
      ref={ref}
      role="toolbar"
      aria-label={textos.comun.seleccionados(cuantos)}
      className="sticky bottom-[84px] z-20 mx-auto flex w-fit max-w-full flex-wrap items-center gap-1.5 rounded-[6px] bg-ink px-3 py-2 text-[13px] text-[#f2f0ea] shadow-[0_14px_34px_rgba(12,12,12,.3)] min-[1001px]:bottom-4"
    >
      <b className="mr-1.5 text-green">{textos.comun.seleccionados(cuantos)}</b>
      {children}
      <BotonBarra tecla="Esc" onClick={onQuitar}>
        <X size={13} strokeWidth={2} aria-hidden />
        {textos.comun.quitarSeleccion}
      </BotonBarra>
    </div>
  );
});

export function BotonBarra({ tecla, onClick, children }: { tecla?: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-keyshortcuts={tecla === "Esc" ? "Escape" : tecla}
      className="inline-flex h-8 items-center gap-1.5 rounded-[4px] px-2.5 font-medium hover:bg-white/10"
    >
      {children}
      {tecla && <kbd className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[3px] border border-[#45433d] px-1 font-mono text-[10.5px] text-[#c2bfb6]">{tecla}</kbd>}
    </button>
  );
}

/** Casilla de selección dentro de una fila o tarjeta clicable: no abre el registro al marcarla. */
export function CasillaSeleccion({ marcada, onCambiar, etiqueta, className }: { marcada: boolean; onCambiar: () => void; etiqueta: string; className?: string }) {
  return (
    <input
      type="checkbox"
      checked={marcada}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={detenerActivacion}
      onChange={onCambiar}
      aria-label={etiqueta}
      className={`h-[15px] w-[15px] flex-shrink-0 cursor-pointer accent-[var(--text)] ${className ?? ""}`}
    />
  );
}
