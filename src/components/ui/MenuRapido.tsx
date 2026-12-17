"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Check, Search } from "lucide-react";
import { normalizarBusqueda } from "@/components/ui/Dropdown";

export interface OpcionMenu {
  value: string;
  label: string;
  /** Color de píldora (estados): se pinta igual que el badge de la fila. */
  color?: { bg: string; c: string };
  /** Opción vigente: se marca con un check y queda enfocada al abrir. */
  actual?: boolean;
}

/**
 * Menú corto para actuar sobre una fila sin abrir el registro (cambiar estado, asignar Project Manager
 * o proveedor, mover una tarjeta). Usa el `popover` nativo del navegador: queda por encima de todo, se
 * cierra con Escape o al hacer clic afuera, y no lo recorta ningún contenedor con scroll.
 *
 * Teclado: flechas para moverse, Enter para elegir, y las primeras 9 opciones también con su número
 * (salvo cuando el foco está en el buscador, donde los números se escriben). Al cerrarse el foco vuelve
 * a lo que lo abrió.
 */
export function MenuRapido({
  abierto,
  ancla,
  titulo,
  opciones,
  onElegir,
  onCerrar,
  buscable,
  devolverFoco,
}: {
  abierto: boolean;
  ancla: HTMLElement | null;
  titulo: string;
  opciones: OpcionMenu[];
  onElegir: (value: string) => void;
  onCerrar: () => void;
  /** Muestra un buscador arriba (listas largas como proveedores o personas). */
  buscable?: boolean;
  /** Dónde dejar el foco al cerrarse, si no es el ancla (p. ej. la fila cuando se abrió con su tecla). */
  devolverFoco?: HTMLElement | null;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const buscadorRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const onCerrarRef = useRef(onCerrar);
  useEffect(() => {
    onCerrarRef.current = onCerrar;
  });

  const q = normalizarBusqueda(query.trim());
  const visibles = q ? opciones.filter((o) => normalizarBusqueda(o.label).includes(q)) : opciones;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!abierto || !el) return;
    const rect = ancla?.getBoundingClientRect();
    const ancho = 260;
    if (rect) {
      const alto = Math.min(360, opciones.length * 36 + (buscable ? 90 : 44));
      const abajo = window.innerHeight - rect.bottom >= alto || rect.top < alto;
      el.style.top = abajo ? `${Math.min(rect.bottom + 4, window.innerHeight - alto - 8)}px` : `${Math.max(8, rect.top - alto - 4)}px`;
      el.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - ancho - 8))}px`;
    }
    if (typeof el.showPopover === "function" && !el.matches(":popover-open")) el.showPopover();
    const enfoque = buscable
      ? buscadorRef.current
      : (el.querySelector<HTMLButtonElement>('[data-actual="true"]') ?? el.querySelector<HTMLButtonElement>("button[data-opcion]"));
    enfoque?.focus();
    return () => {
      // Al cerrarse (o desmontarse) el foco vuelve a lo que lo abrió, para seguir con el teclado.
      const destino = devolverFoco ?? ancla;
      if (destino && document.contains(destino)) destino.focus({ preventScroll: true });
    };
  }, [abierto, ancla, devolverFoco, buscable, opciones.length]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- el buscador arranca vacío cada vez que se abre
    if (!abierto) setQuery("");
  }, [abierto]);

  if (!abierto) return null;

  function elegir(value: string) {
    onElegir(value);
    onCerrarRef.current();
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const botones = Array.from(ref.current?.querySelectorAll<HTMLButtonElement>("button[data-opcion]") ?? []);
    const i = botones.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === "Escape") {
      // preventDefault: que no cierre también el panel o modal que haya debajo (ver use-escape-stack).
      e.preventDefault();
      e.stopPropagation();
      onCerrarRef.current();
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const sig = e.key === "ArrowDown" ? (i + 1) % botones.length : (i - 1 + botones.length) % botones.length;
      botones[i < 0 ? 0 : sig]?.focus();
      return;
    }
    if (e.key === "Tab") {
      // El menú no atrapa el foco: Tab lo cierra y sigue con el orden normal de la página.
      onCerrarRef.current();
      return;
    }
    const enBuscador = e.target === buscadorRef.current;
    if (enBuscador && e.key === "Enter") {
      e.preventDefault();
      if (visibles[0]) elegir(visibles[0].value);
      return;
    }
    if (!enBuscador && /^[1-9]$/.test(e.key)) {
      const o = visibles[Number(e.key) - 1];
      if (o) {
        e.preventDefault();
        elegir(o.value);
      }
    }
  }

  return (
    <div
      ref={ref}
      popover="auto"
      data-menu-rapido
      role="dialog"
      aria-label={titulo}
      onKeyDown={onKeyDown}
      onToggle={(e) => {
        if ((e as unknown as { newState?: string }).newState === "closed") onCerrarRef.current();
      }}
      // El popover nativo viene centrado por el navegador: se anula para pegarlo al botón que lo abrió.
      style={{ position: "fixed", inset: "auto", margin: 0 }}
      className="w-[260px] max-w-[calc(100vw-16px)] overflow-hidden rounded-[var(--radius-lg)] border border-text bg-surface p-0 text-text shadow-[0_14px_34px_rgba(12,12,12,0.16)]"
    >
      <div className="border-b border-divider bg-soft px-3 py-2 text-[12px] text-text-2">{titulo}</div>
      {buscable && (
        <div className="flex items-center gap-1.5 border-b border-divider px-3 py-2">
          <Search size={13} strokeWidth={2} className="flex-shrink-0 text-text-3" aria-hidden />
          <input
            ref={buscadorRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Escribe para buscar…"
            aria-label={`Buscar en ${titulo}`}
            className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-text-3"
          />
        </div>
      )}
      <div className="max-h-[280px] overflow-y-auto py-1">
        {visibles.length === 0 && <div className="px-3 py-3 text-center text-[12.5px] text-text-3">Sin resultados</div>}
        {visibles.map((o, i) => (
          <button
            key={o.value}
            type="button"
            data-opcion
            data-actual={o.actual ? "true" : undefined}
            aria-current={o.actual ? "true" : undefined}
            onClick={() => elegir(o.value)}
            className="flex w-full cursor-pointer items-center gap-2.5 px-3 py-[7px] text-left text-[13px] outline-none hover:bg-gray-light focus-visible:bg-gray-light"
          >
            <span className="flex h-3.5 w-3.5 flex-shrink-0 items-center justify-center text-[#00A85A]" aria-hidden>
              {o.actual && <Check size={13} strokeWidth={2.6} />}
            </span>
            {o.color ? (
              <span className="min-w-0 truncate rounded-[20px] px-[9px] py-[3px] text-[11.5px] font-medium" style={{ background: o.color.bg, color: o.color.c }}>
                {o.label}
              </span>
            ) : (
              <span className="min-w-0 flex-1 truncate">{o.label}</span>
            )}
            {i < 9 && (
              <kbd className="ml-auto inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[3px] border border-border border-b-2 bg-surface px-1 font-mono text-[10.5px] text-text-2" aria-hidden>
                {i + 1}
              </kbd>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
