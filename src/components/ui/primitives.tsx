"use client";

import { type ButtonHTMLAttributes, type ReactNode } from "react";
import clsx from "clsx";
import { LayoutGrid, Rows3, Search, Star, X, type LucideIcon } from "lucide-react";
import { initials } from "@/lib/format";
import { COUNTRY_BADGE_COLORS } from "@/lib/constants";
import { countryCode } from "@/lib/geo";

/* -------------------------------------------------------------------------- */
/* Button                                                                      */
/* -------------------------------------------------------------------------- */
type ButtonVariant = "primary" | "ghost" | "danger";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: "md" | "sm";
  icon?: LucideIcon;
}

/** :active (al presionar) agregado 2026-09-01 -- antes solo había :hover, sin
 * ningún cambio visual al hacer clic/tap (pedido explícito: "el cambio de
 * color en los botones al presionarlos"). */
const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: "bg-teal-mid text-white hover:bg-green hover:text-ink active:bg-teal active:text-white",
  ghost: "bg-surface text-text border border-border hover:bg-gray-light hover:border-border-strong active:bg-border",
  danger: "bg-red-light text-red border border-transparent hover:opacity-85 active:opacity-70",
};

export function Button({ variant = "ghost", size = "md", icon: Icon, className, children, ...props }: ButtonProps) {
  return (
    <button
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-[var(--radius-md)] font-medium transition-all duration-150 active:scale-[0.98] cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100",
        size === "md" ? "px-3.5 py-2 text-[13px]" : "px-2.5 py-1.5 text-xs",
        VARIANT_CLASSES[variant],
        className,
      )}
      {...props}
    >
      {Icon && <Icon size={size === "md" ? 15 : 13} strokeWidth={2} />}
      {children}
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* Badge / Tag                                                                 */
/* -------------------------------------------------------------------------- */
export function Badge({
  children,
  bg,
  color,
  className,
}: {
  children: ReactNode;
  bg: string;
  color: string;
  className?: string;
}) {
  // Píldora (border-radius 20px, 11px/500, padding 3px 9px) -- es la forma que
  // el mockup aprobado usa para los estados en tarjeta, tabla y detalle.
  return (
    <span
      className={clsx("inline-flex items-center rounded-[20px] px-[9px] py-[3px] text-[11px] font-medium", className)}
      style={{ background: bg, color }}
    >
      {children}
    </span>
  );
}

export function Tag({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={clsx("rounded-[20px] px-[9px] py-[3px] text-[11px] font-medium bg-gray-light text-text-2", className)}
    >
      {children}
    </span>
  );
}

/** Small 2-letter country chip, replaces flag emoji. */
export function CountryBadge({ pais }: { pais: string | undefined }) {
  const code = countryCode(pais);
  const c = COUNTRY_BADGE_COLORS[code];
  return (
    <Badge bg={c.bg} color={c.c} className="font-semibold tracking-wide">
      {code === "OTHER" ? "—" : code}
    </Badge>
  );
}

/* -------------------------------------------------------------------------- */
/* Avatar                                                                      */
/* -------------------------------------------------------------------------- */
/**
 * Avatar de entidad (cliente/proveedor/proyecto): cuadrado negro con texto
 * verde -- ported 2026-08-28 del mockup aprobado (antes era un círculo con
 * paleta rotativa de 8 colores vía avatarColor(idx)). `idx` se deja opcional
 * y sin uso solo para no tocar los 6 call sites existentes que aún lo pasan.
 */
export function Avatar({
  nombre,
  size = "md",
}: {
  nombre: string;
  idx?: number;
  size?: "md" | "lg" | "sm";
}) {
  // 38px en tarjeta y 44px en el encabezado del detalle: medidas del mockup
  // aprobado (antes 34/48). `sm` (22px) es el de las filas de tabla.
  const px = size === "lg" ? 44 : size === "sm" ? 22 : 38;
  const fontSize = size === "lg" ? 15 : size === "sm" ? 9 : 13;
  return (
    <div
      className="flex flex-shrink-0 items-center justify-center rounded-[3px] bg-ink font-semibold text-green"
      style={{ width: px, height: px, fontSize }}
    >
      {initials(nombre)}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Stars (SVG rating)                                                          */
/* -------------------------------------------------------------------------- */
export function Stars({ n, size = 13 }: { n: number; size?: number }) {
  // Verdes (#00A85A relleno / #C9C6BE contorno vacío) -- ported del HTML
  // aprobado (kPromStars en el prototipo). Antes quedaron en naranja
  // (#EF9F27) por error; el color real de la calificación en todo el
  // sistema es el mismo verde oscuro que usa "Valoración promedio".
  // Un promedio (4.5) se redondea a estrellas completas; el número exacto lo dice la etiqueta.
  const llenas = Math.round(n);
  return (
    <span className="inline-flex items-center gap-[1px]" role="img" aria-label={`${n} de 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          size={size}
          strokeWidth={i <= llenas ? 0 : 1.5}
          fill={i <= llenas ? "#00A85A" : "none"}
          stroke={i <= llenas ? "#00A85A" : "#C9C6BE"}
        />
      ))}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Empty state                                                                 */
/* -------------------------------------------------------------------------- */
/**
 * `tone: "danger"` + `action` cubre el caso de que la carga inicial haya
 * fallado (ver el campo `error` de los stores de clientes/proveedores/
 * proyectos): mismo layout que el vacío normal, ícono y texto en rojo, y un
 * botón para reintentar en vez de dejar a la persona sin salida.
 */
export function EmptyState({
  icon: Icon,
  title,
  tone = "neutral",
  action,
}: {
  icon: LucideIcon;
  title: string;
  tone?: "neutral" | "danger";
  action?: { label: string; onClick: () => void };
}) {
  return (
    <div
      className={clsx(
        "col-span-full flex flex-col items-center gap-2 py-14 text-center",
        tone === "danger" ? "text-red" : "text-text-2",
      )}
    >
      <Icon size={28} strokeWidth={1.5} className={tone === "danger" ? "text-red" : "text-text-3"} />
      <div className="text-[13px]">{title}</div>
      {action && (
        <Button variant="ghost" size="sm" className="mt-1" onClick={action.onClick}>
          {action.label}
        </Button>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Stat card                                                                   */
/* -------------------------------------------------------------------------- */
/**
 * `accent` pinta el número con el color del estado que resume la tarjeta --
 * en el mockup aprobado los KPI "Activos" van en verde (#036B3C) y
 * "Prospectos" en ámbar (#7A4E00), no todos en negro.
 */
const ACENTOS: Record<string, string> = {
  "#036B3C": "var(--success)",
  "#27500A": "var(--success)",
  "#7A4E00": "var(--amber)",
  "#8A2525": "var(--red)",
  "#0C0C0C": "var(--text)",
};

export function StatCard({
  n,
  label,
  accent,
  icon: Icon,
}: {
  n: ReactNode;
  label: string;
  accent?: string;
  /** Ícono opcional (2026-09-18, rediseño de Informes) -- una pastilla suave arriba a la
   * derecha, con el mismo `accent` de la cifra cuando lo hay. Opt-in: las tarjetas que ya
   * existían en Clientes/Proveedores/Proyectos no pasan `icon` y no cambian de aspecto. */
  icon?: LucideIcon;
}) {
  // Los acentos escritos en hexadecimal se pasan a las variables del tema para que se lean también en modo oscuro.
  // En cero, o sin dato, no se pinta: un 0 en rojo parecía una alerta.
  const color = accent && n !== 0 && n !== "—" ? (ACENTOS[accent.toUpperCase()] ?? accent) : undefined;
  return (
    <div className="relative min-h-[80px] overflow-hidden rounded-[var(--radius-lg)] border border-border bg-surface px-4 py-3.5 shadow-[0_1px_3px_rgba(12,12,12,.04)] transition-shadow hover:shadow-[0_2px_10px_rgba(12,12,12,.07)]">
      {Icon && (
        <span
          className="absolute right-3.5 top-3.5 flex h-7 w-7 items-center justify-center rounded-full bg-gray-light"
          style={color ? { color, background: `color-mix(in srgb, ${color} 10%, transparent)` } : undefined}
        >
          <Icon size={14} strokeWidth={1.8} />
        </span>
      )}
      <div className={clsx("font-mono text-[10px] uppercase tracking-[0.12em] text-text-3", Icon && "pr-8")}>{label}</div>
      <div className="mt-1.5 text-[28px] font-semibold leading-none tracking-[-0.03em]" style={color ? { color } : undefined}>
        {n}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* View toggle (Tarjetas / Tabla)                                              */
/* -------------------------------------------------------------------------- */
/** Alterna entre vista de tarjetas y tabla en las 3 listas de base de datos
 * (Clientes/Proveedores/Proyectos) -- ported 2026-09-02 del HTML aprobado. */
export function ViewToggle({ view, onChange }: { view: "cards" | "table"; onChange: (v: "cards" | "table") => void }) {
  return (
    <div className="inline-flex items-center gap-0.5 rounded-[var(--radius-lg)] border border-border bg-gray-light p-0.5">
      <button
        type="button"
        onClick={() => onChange("cards")}
        aria-pressed={view === "cards"}
        className={clsx(
          "flex items-center gap-1.5 rounded-[3px] px-2.5 py-1.5 text-[13px] font-medium transition-colors",
          view === "cards" ? "bg-surface text-text shadow-sm" : "text-text-2 hover:text-text",
        )}
      >
        <LayoutGrid size={14} strokeWidth={1.8} />
        Tarjetas
      </button>
      <button
        type="button"
        onClick={() => onChange("table")}
        aria-pressed={view === "table"}
        className={clsx(
          "flex items-center gap-1.5 rounded-[3px] px-2.5 py-1.5 text-[13px] font-medium transition-colors",
          view === "table" ? "bg-surface text-text shadow-sm" : "text-text-2 hover:text-text",
        )}
      >
        <Rows3 size={14} strokeWidth={1.8} />
        Tabla
      </button>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Search input                                                                */
/* -------------------------------------------------------------------------- */
export function SearchInput({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <div className="relative w-full max-w-[260px]">
      <Search
        size={13}
        strokeWidth={2}
        className="pointer-events-none absolute left-[9px] top-1/2 -translate-y-1/2 text-text-3"
      />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-[var(--radius-md)] border border-border bg-surface py-1.5 pl-[27px] pr-2.5 text-[13px] text-text outline-none transition-colors focus:border-teal-mid"
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Active filter chips                                                        */
/* -------------------------------------------------------------------------- */
export interface FilterChip {
  key: string;
  label: string;
}

/**
 * Chips de filtros aplicados -- ported del mockup aprobado: etiqueta
 * "APLICADOS" monoespaciada seguida de píldoras negras (28px de alto,
 * radio 20px) que al pasar el mouse se invierten a verde, y "Limpiar todo"
 * subrayado al final.
 *
 * `variant="panel"` es la forma del mockup: los chips viven DENTRO de la
 * tarjeta de filtros, separados por un borde superior. `"standalone"` (el
 * valor por defecto) mantiene la fila suelta debajo del panel, que es como
 * la usan todavía Proveedores y Proyectos.
 */
export function ActiveFilters({
  chips,
  onRemove,
  onClearAll,
  variant = "standalone",
}: {
  chips: FilterChip[];
  onRemove: (key: string) => void;
  onClearAll: () => void;
  variant?: "standalone" | "panel";
}) {
  if (chips.length === 0) return null;
  return (
    <div
      className={clsx(
        "flex flex-wrap items-center gap-1.5",
        variant === "panel" ? "mt-3 border-t border-border pt-3" : "mb-4",
      )}
    >
      <span className="mr-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-text-3">Aplicados</span>
      {chips.map((chip) => (
        <span
          key={chip.key}
          className="inline-flex h-7 items-center gap-1.5 rounded-[20px] bg-text pl-[11px] pr-2 text-xs text-bg transition-colors hover:bg-green hover:text-ink"
        >
          {chip.label}
          <button
            type="button"
            onClick={() => onRemove(chip.key)}
            className="flex cursor-pointer items-center rounded-[20px] border-none bg-transparent p-0.5 text-inherit hover:bg-white/15"
            aria-label={`Quitar filtro ${chip.label}`}
          >
            <X size={12} strokeWidth={2.2} />
          </button>
        </span>
      ))}
      <button
        type="button"
        onClick={onClearAll}
        className="ml-1 cursor-pointer border-none bg-transparent px-0.5 text-xs text-text-3 underline hover:text-text"
      >
        Limpiar todo
      </button>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Tabs (header nav)                                                          */
/* -------------------------------------------------------------------------- */
export function TabsShell({ children, className }: { children: ReactNode; className?: string }) {
  // `self-start` en los consumidores que viven dentro de un `flex flex-col` -- por defecto un
  // flex item se estira al ancho del contenedor (align-items: stretch), así que sin eso la
  // franja gris queda ocupando todo el ancho de la página en vez de ajustarse a los botones.
  return <div className={clsx("inline-flex max-w-full gap-0.5 overflow-x-auto rounded-[var(--radius-lg)] bg-track p-[3px]", className)}>{children}</div>;
}

export function TabButton({
  active,
  icon: Icon,
  children,
  ...props
}: { active: boolean; icon?: LucideIcon; children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      aria-pressed={active}
      className={clsx(
        // `bg-transparent`/`bg-surface` no pueden ir los dos en la misma clase base: al
        // compilar, Tailwind ordena las utilidades por su posición en la hoja de estilos, no
        // por el orden del string, así que "el último que se declara gana" no depende de cuál
        // se escribió después aquí -- por eso antes el botón activo nunca se veía blanco (el
        // `bg-transparent` de la base le ganaba a `bg-surface` sin importar `active`). Cada
        // rama trae su propio fondo, nunca los dos a la vez.
        "inline-flex h-[34px] flex-shrink-0 cursor-pointer items-center gap-[7px] rounded-[var(--radius-md)] border-none px-[13px] text-[13px] font-medium text-text transition-colors",
        active ? "bg-surface shadow-[0_1px_2px_rgba(12,12,12,.1)] [[data-theme=dark]_&]:bg-border-strong" : "bg-transparent hover:bg-bg",
      )}
      {...props}
    >
      {Icon && <Icon size={14} strokeWidth={2} />}
      {children}
    </button>
  );
}

// Dropdown y Pagination viven en su propio archivo; se reexportan aquí para no cambiar los imports.
export { Dropdown, normalizarBusqueda, type DropdownGroup, type DropdownOption } from "./Dropdown";
export { Pagination } from "./Pagination";
