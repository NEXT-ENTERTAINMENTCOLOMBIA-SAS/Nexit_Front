"use client";

import { useEffect } from "react";
import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { useUiStore, type ToastVariant } from "@/store/ui-store";
import { esCampoDeTexto } from "@/hooks/use-atajos";

const ICONS: Record<ToastVariant, typeof CheckCircle2> = {
  success: CheckCircle2,
  info: Info,
  danger: AlertTriangle,
};

/** Color del ícono por variante -- el mockup solo mostraba el caso "success"
 * (palomita verde), acá se extiende el mismo criterio a las otras dos
 * variantes usando los tokens semánticos que ya existen (--blue/--red). */
const ICON_COLOR: Record<ToastVariant, string> = {
  success: "text-green",
  info: "text-blue",
  danger: "text-red",
};

export function Toaster() {
  const toasts = useUiStore((s) => s.toasts);
  const dismissToast = useUiStore((s) => s.dismissToast);

  // Ctrl+Z (⌘Z) deshace el último cambio rápido mientras su aviso sigue en pantalla. Dentro de un campo
  // de texto se deja el deshacer normal del navegador.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.key.toLowerCase() !== "z") return;
      if (esCampoDeTexto(e.target)) return;
      if (useUiStore.getState().ejecutarUltimaAccion()) e.preventDefault();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    // bottom-[88px]: por encima del pie de los formularios laterales (Cancelar / Guardar) y de la barra
    // inferior de móvil -- a 26px el aviso de "Falta completar…" tapaba justo el botón de guardar.
    // aria-live: los lectores de pantalla anuncian cada aviso (antes eran mudos).
    <div role="status" aria-live="polite" className="pointer-events-none fixed bottom-[88px] left-1/2 z-[100] flex max-w-[calc(100vw-32px)] -translate-x-1/2 flex-col items-center gap-2.5">
      {toasts.map((toast) => {
        const Icon = ICONS[toast.variant];
        return (
          <div
            key={toast.id}
            className="flex items-center gap-2.5 rounded-[var(--radius-lg)] bg-text px-[18px] py-[13px] text-[14px] font-medium text-bg shadow-[0_14px_40px_rgba(12,12,12,0.3)]"
          >
            <Icon size={16} strokeWidth={2.2} className={ICON_COLOR[toast.variant]} />
            {toast.message}
            {toast.accion && (
              <button
                type="button"
                onClick={() => {
                  dismissToast(toast.id);
                  toast.accion?.onClick();
                }}
                className="pointer-events-auto ml-1.5 inline-flex items-center gap-1.5 rounded-[var(--radius-md)] border border-bg/30 px-2 py-1 text-[12.5px] font-semibold text-green hover:bg-bg/10"
              >
                {toast.accion.label}
                <kbd className="font-mono text-[10.5px] font-medium text-bg/70">Ctrl+Z</kbd>
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
