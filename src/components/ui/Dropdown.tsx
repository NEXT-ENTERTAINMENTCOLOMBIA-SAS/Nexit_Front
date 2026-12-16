"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import { Check, ChevronDown, Search } from "lucide-react";

/* -------------------------------------------------------------------------- */
/* Dropdown (custom select)                                                    */
/* -------------------------------------------------------------------------- */
export interface DropdownOption {
  value: string;
  label: string;
}

export interface DropdownGroup {
  label: string;
  options: DropdownOption[];
}

/**
 * Selector con panel desplegable propio -- ported 2026-09-03 del mockup
 * aprobado (patrón `mkDD` del HTML): un botón de 40px con el valor actual y
 * una flecha, que abre un panel (borde negro, radio 4px, sombra) con un
 * check verde junto a la opción elegida. Reemplaza el `<select>` nativo en
 * los filtros y en los formularios -- el navegador no puede reproducir ese
 * panel con un `<select>` normal, por eso es un componente aparte y no solo
 * una nueva clase sobre `Select`.
 *
 * `groups` es opcional (usa `options` normalmente) -- lo necesita el estado
 * del proyecto, que en el sistema real está organizado por fase (algo que el
 * mockup no modelaba con un `<optgroup>`, pero es dato real y no se podía
 * perder solo por pasar del `<select>` nativo a este panel).
 */
/** Sin tildes y en minúsculas, para que buscar "bogota" encuentre "Bogotá" -- exportado porque
 *  Configuración (CatalogList/UbicacionesSection) reusa exactamente la misma normalización para
 *  sus buscadores en vez de duplicarla (2026-09-10). */
export function normalizarBusqueda(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/** A partir de cuántas opciones vale la pena mostrar el campo de búsqueda --
 * con 2-3 opciones (p. ej. sí/no) el campo solo estorba. */
const DROPDOWN_SEARCH_THRESHOLD = 6;

export function Dropdown({
  value,
  onChange,
  placeholder,
  options,
  groups,
  disabled,
  disabledHint,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  options?: DropdownOption[];
  groups?: DropdownGroup[];
  disabled?: boolean;
  /** Texto del botón mientras está deshabilitado (ej. "— elige país primero —"). */
  disabledHint?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  /**
   * Posición del panel en coordenadas de viewport (Alicia 2026-09-19: "la categoría se está
   * cortando... apenas abre el selector se pone todo raro, esta parte se corta"). El panel ya no
   * es un hijo `absolute` del botón -- se saca por portal a `document.body` y se posiciona con
   * `position: fixed` calculado desde `getBoundingClientRect()`. Antes, un dropdown angosto (p.
   * ej. "Categoría", que comparte fila con "Nombre" y se lleva la parte chica) con opciones de
   * texto largo abría un panel `w-max` que se salía del ancho del Drawer -- y como el Drawer
   * tiene scroll vertical (`overflow-y-auto`, que por la spec de CSS fuerza también el eje X a
   * `auto`), lo que se salía del Drawer quedaba cortado en vez de solo salirse de la pantalla. Con
   * el portal, el único límite real es el viewport, así que abre hacia arriba/abajo e
   * izquierda/derecha según haya espacio, sin importar en qué contenedor con scroll esté metido.
   */
  const [panelPos, setPanelPos] = useState<{ top?: number; bottom?: number; left?: number; right?: number; minWidth: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  // El panel ahora vive por portal en document.body, fuera del DOM de `ref` -- el click-afuera ya
  // no puede detectarse solo con `ref.current.contains(...)` (todo click dentro del panel
  // contaría como "afuera" del botón), así que se revisa contra los dos.
  const panelRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    function onClick(e: MouseEvent) {
      const target = e.target as Node;
      if (ref.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault(); // que no cierre también el panel donde está este desplegable
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      // Limpiar el buscador al cerrar: se corre una sola vez por cierre y no encadena renders
      // (el panel ya está desmontado).
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setQuery("");
      return;
    }
    // Estimado de alto/ancho del panel (lista + buscador si aplica) para decidir de qué lado hay
    // espacio real -- no hace falta exacto, solo evitar que se salga de la pantalla.
    const flat = groups ? groups.flatMap((g) => g.options) : (options ?? []);
    const estimatedHeight = Math.min(266, flat.length * 33 + 40) + (flat.length > DROPDOWN_SEARCH_THRESHOLD ? 44 : 0) + 20;
    const labelLengths = [placeholder.length, ...flat.map((o) => o.label.length)];
    const estimatedWidth = Math.min(290, Math.max(...labelLengths) * 7 + 40);
    const rect = ref.current?.getBoundingClientRect();
    if (rect) {
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      const openUpward = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
      const spaceRight = window.innerWidth - rect.left;
      const spaceLeft = rect.right;
      const openLeftward = spaceRight < estimatedWidth && spaceLeft > spaceRight;
      setPanelPos({
        ...(openUpward ? { bottom: window.innerHeight - rect.top + 5 } : { top: rect.bottom + 5 }),
        ...(openLeftward ? { right: window.innerWidth - rect.right } : { left: rect.left }),
        minWidth: rect.width,
      });
    }
    searchRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo debe recalcular al abrir/cerrar
  }, [open]);

  const flatOptions = groups ? groups.flatMap((g) => g.options) : (options ?? []);
  const current = flatOptions.find((o) => o.value === value)?.label;
  const label = disabled ? (disabledHint ?? placeholder) : (current ?? placeholder);
  const showSearch = flatOptions.length > DROPDOWN_SEARCH_THRESHOLD;

  const q = normalizarBusqueda(query.trim());
  const coincide = (o: DropdownOption) => !q || normalizarBusqueda(o.label).includes(q);
  const filteredOptions = (options ?? []).filter(coincide);
  const filteredGroups = groups?.map((g) => ({ ...g, options: g.options.filter(coincide) })).filter((g) => g.options.length > 0);
  const totalMatches = filteredGroups ? filteredGroups.reduce((n, g) => n + g.options.length, 0) : filteredOptions.length;

  function selectFirstMatch() {
    const first = filteredGroups ? filteredGroups[0]?.options[0] : filteredOptions[0];
    if (first) {
      onChange(first.value);
      setOpen(false);
    }
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        // El texto completo por si el botón lo trunca (un nombre de categoría largo, p. ej.) --
        // Alicia 2026-09-19.
        title={current ?? undefined}
        className={clsx(
          "flex h-10 w-full cursor-pointer items-center gap-2 rounded-[var(--radius-md)] border px-[11px] text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60",
          current ? "border-text bg-surface font-medium text-text" : "border-border bg-bg font-normal text-text",
          !disabled && "hover:border-text hover:bg-surface",
        )}
      >
        <span className="min-w-0 flex-1 truncate">{label}</span>
        <ChevronDown size={14} strokeWidth={2} className="flex-shrink-0 text-text-3" />
      </button>
      {open && !disabled && panelPos && createPortal(
        <>
          <div className="fixed inset-0 z-[60]" onClick={() => setOpen(false)} />
          <div
            ref={panelRef}
            style={{
              top: panelPos.top,
              bottom: panelPos.bottom,
              left: panelPos.left,
              right: panelPos.right,
              minWidth: panelPos.minWidth,
            }}
            className="fixed z-[61] flex max-h-[266px] w-max max-w-[min(290px,calc(100vw-24px))] flex-col overflow-y-auto rounded-[var(--radius-lg)] border border-text bg-surface p-[5px] shadow-[0_12px_34px_rgba(12,12,12,0.16)]"
          >
            {showSearch && (
              <div className="sticky top-0 z-[1] -mx-[5px] -mt-[5px] mb-[5px] flex items-center gap-1.5 border-b border-divider bg-surface px-[9px] py-[7px]">
                <Search size={13} strokeWidth={2} className="flex-shrink-0 text-text-3" />
                <input
                  ref={searchRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      selectFirstMatch();
                    }
                  }}
                  placeholder="Escribe para buscar…"
                  className="min-w-0 flex-1 bg-transparent text-sm text-text outline-none placeholder:text-text-3"
                />
              </div>
            )}
            <div role="listbox" aria-label={placeholder} className="flex flex-col gap-[1px]">
              {!q && <DropdownItem label={placeholder} selected={!value} onClick={() => { onChange(""); setOpen(false); }} />}
              {filteredGroups
                ? filteredGroups.map((g) => (
                    <div key={g.label} role="group" aria-label={g.label}>
                      <div aria-hidden className="px-[9px] pb-1 pt-2 font-mono text-[10px] uppercase tracking-[0.1em] text-text-3">
                        {g.label}
                      </div>
                      {g.options.map((o) => (
                        <DropdownItem
                          key={o.value}
                          label={o.label}
                          selected={value === o.value}
                          onClick={() => { onChange(o.value); setOpen(false); }}
                        />
                      ))}
                    </div>
                  ))
                : filteredOptions.map((o) => (
                    <DropdownItem
                      key={o.value}
                      label={o.label}
                      selected={value === o.value}
                      onClick={() => { onChange(o.value); setOpen(false); }}
                    />
                  ))}
              {showSearch && totalMatches === 0 && (
                <div className="px-[9px] py-3 text-center text-[13px] text-text-3">Sin resultados para “{query}”</div>
              )}
            </div>
          </div>
        </>,
        document.body,
      )}
    </div>
  );
}

function DropdownItem({ label, selected, onClick }: { label: string; selected: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      onClick={onClick}
      // El fondo va por clase (no por `style` inline como antes): un `style` inline gana
      // siempre sobre `hover:bg-gray-light` sin importar cuál se declaró después, así que la
      // opción no seleccionada nunca se resaltaba al pasar el mouse -- mismo defecto que el
      // de TabButton, solo que aquí con `style` en vez de una clase base fija.
      className={clsx(
        "flex w-full cursor-pointer items-center gap-[9px] whitespace-nowrap rounded-[3px] px-[9px] py-2 text-left text-sm text-text hover:bg-gray-light",
        selected ? "bg-gray-light" : "bg-transparent",
      )}
    >
      <span className="flex h-3.5 w-3.5 flex-shrink-0 items-center justify-center text-[#00A85A]">
        {selected && <Check size={14} strokeWidth={2.6} />}
      </span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
    </button>
  );
}
