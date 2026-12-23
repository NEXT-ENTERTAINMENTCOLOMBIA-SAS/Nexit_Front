"use client";

import { Star } from "lucide-react";

/**
 * Selector de 1 a 5 estrellas -- ported del mockup aprobado (fmStars): fila
 * suelta de 46px (misma altura que los demás campos del formulario, sin caja
 * propia), estrellas verdes (#00A85A), y un clic sobre la estrella ya
 * marcada como tope quita la valoración (null: el back no acepta 0).
 * Antes usaba naranja (#EF9F27) -- el mismo color equivocado que ya se
 * corrigió en `Stars` (primitives.tsx), la versión de solo lectura.
 */
export function StarRatingInput({ value, onChange }: { value: number | null; onChange: (n: number | null) => void }) {
  const actual = value ?? 0;
  return (
    <div className="flex h-[46px] items-center gap-[3px]">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(value === n ? null : n)}
          className="flex cursor-pointer items-center rounded border-none bg-transparent p-0.5"
          aria-label={`${n} de 5`}
          aria-pressed={n === value}
          title={`${n} de 5`}
        >
          <Star size={22} strokeWidth={1.5} fill={n <= actual ? "#00A85A" : "none"} stroke={n <= actual ? "#00A85A" : "#9C9992"} />
        </button>
      ))}
    </div>
  );
}

/**
 * Calificación directa en una tarjeta o fila, sin abrir el registro: un clic guarda. Otro clic en la
 * misma estrella la quita (null). Los clics no llegan a la tarjeta, que abriría el detalle.
 */
export function StarRatingRapida({
  value,
  onCalificar,
  etiqueta,
  etiquetaEstrella,
  guardando = false,
}: {
  value: number | null | undefined;
  onCalificar: (n: number | null) => void;
  etiqueta: string;
  etiquetaEstrella: (n: number) => string;
  guardando?: boolean;
}) {
  const actual = value ?? 0;
  return (
    <div
      role="group"
      aria-label={etiqueta}
      aria-busy={guardando}
      className={`flex items-center ${guardando ? "opacity-60" : ""}`}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && e.stopPropagation()}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          // aria-disabled y no disabled: así no se pierde el foco del teclado mientras se guarda.
          aria-disabled={guardando}
          onClick={() => {
            if (!guardando) onCalificar(n === actual ? null : n);
          }}
          aria-label={etiquetaEstrella(n)}
          aria-pressed={n === actual}
          title={`${n} de 5`}
          className="group/estrella flex h-6 w-6 cursor-pointer items-center justify-center rounded-[var(--radius-md)] border-none bg-transparent p-0 hover:bg-success-light"
        >
          <Star size={15} strokeWidth={1.5} fill={n <= actual ? "#00A85A" : "none"} stroke={n <= actual ? "#00A85A" : "#9C9992"} className="group-hover/estrella:stroke-[#00A85A]" aria-hidden />
        </button>
      ))}
    </div>
  );
}
