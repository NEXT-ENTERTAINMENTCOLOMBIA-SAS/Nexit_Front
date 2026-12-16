"use client";

import clsx from "clsx";
import { ChevronLeft, ChevronRight } from "lucide-react";

/* -------------------------------------------------------------------------- */
/* Pagination                                                                  */
/* -------------------------------------------------------------------------- */
/**
 * Paginación de las listas (Clientes/Proveedores/Proyectos) -- ported del
 * mockup aprobado: selector de "Filas" (10/15/20/Todas) a la izquierda,
 * rango actual ("1–10 de 24") a la derecha, y botones de página (solo si
 * hay más de una) al final. Antes esto faltaba por completo en la vista de
 * tabla y de tarjetas -- las listas largas no tenían forma de paginarse.
 */
/**
 * Números de página a mostrar, con "…" donde se saltan -- 1, la página
 * actual +/-1, y la última, siempre. Antes se pintaba un botón POR CADA
 * página (`Array.from({length: pages})`); con pocas páginas no se notaba,
 * pero con muchas (p. ej. Proveedores: 138 registros / 15 por página = 10
 * páginas) la fila se llenaba de botones y quedaba amontonada -- lo que
 * Alicia describió como que la paginación "no se acomoda", sobre todo ahora
 * que vive justo encima de las tarjetas. Con esto la fila nunca crece más
 * de ~7 botones sin importar cuántas páginas haya en total.
 */
export function paginaNumeros(current: number, pages: number): (number | "…")[] {
  const delta = 1;
  const left = Math.max(2, current - delta);
  const right = Math.min(pages - 1, current + delta);
  const items: (number | "…")[] = [1];
  if (left > 2) items.push("…");
  for (let i = left; i <= right; i++) items.push(i);
  if (right < pages - 1) items.push("…");
  if (pages > 1) items.push(pages);
  return items;
}

export function Pagination({
  total,
  page,
  perPage,
  onPageChange,
  onPerPageChange,
  perPageOptions = [10, 15, 20, 0],
}: {
  total: number;
  /** Página actual, 1-indexada. */
  page: number;
  /** Filas por página; 0 significa "Todas". */
  perPage: number;
  onPageChange: (page: number) => void;
  onPerPageChange: (perPage: number) => void;
  perPageOptions?: number[];
}) {
  const per = perPage === 0 ? Math.max(total, 1) : perPage;
  const pages = Math.max(1, Math.ceil(total / per));
  const current = Math.min(page, pages);
  const start = (current - 1) * per;
  const rangeLabel = total > 0 ? `${start + 1}–${Math.min(start + per, total)} de ${total}` : "0 de 0";

  return (
    <div className="flex flex-wrap items-center gap-[18px]">
      <div className="flex items-center gap-2.5">
        <span className="text-[13px] text-text-2">Filas</span>
        <div className="flex gap-1">
          {perPageOptions.map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={perPage === n}
              onClick={() => onPerPageChange(n)}
              className={clsx(
                "h-8 min-w-[36px] cursor-pointer rounded-[var(--radius-md)] border px-2.5 text-[13px] transition-colors",
                perPage === n
                  ? "border-text bg-ink font-semibold text-white"
                  : "border-border bg-surface font-normal text-text-2 hover:border-text",
              )}
            >
              {n === 0 ? "Todas" : n}
            </button>
          ))}
        </div>
      </div>

      <span className="ml-auto font-mono text-xs text-text-3">{rangeLabel}</span>

      {pages > 1 && (
        <div className="flex items-center gap-1">
          <button
            type="button"
            title="Anterior"
            aria-label="Página anterior"
            disabled={current === 1}
            onClick={() => onPageChange(current - 1)}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface text-text transition-colors hover:border-text disabled:cursor-default disabled:text-border-strong disabled:hover:border-border"
          >
            <ChevronLeft size={15} strokeWidth={2} />
          </button>
          {paginaNumeros(current, pages).map((n, i) =>
            n === "…" ? (
              <span key={`e${i}`} className="flex h-8 min-w-[20px] items-center justify-center text-[13px] text-text-3">
                …
              </span>
            ) : (
              <button
                key={n}
                type="button"
                aria-current={n === current ? "page" : undefined}
                onClick={() => onPageChange(n)}
                className={clsx(
                  "h-8 min-w-[32px] cursor-pointer rounded-[var(--radius-md)] border px-2 text-[13px] transition-colors",
                  n === current
                    ? "border-text bg-ink font-semibold text-white"
                    : "border-border bg-surface font-normal text-text hover:border-text",
                )}
              >
                {n}
              </button>
            ),
          )}
          <button
            type="button"
            title="Siguiente"
            aria-label="Página siguiente"
            disabled={current === pages}
            onClick={() => onPageChange(current + 1)}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface text-text transition-colors hover:border-text disabled:cursor-default disabled:text-border-strong disabled:hover:border-border"
          >
            <ChevronRight size={15} strokeWidth={2} />
          </button>
        </div>
      )}
    </div>
  );
}
