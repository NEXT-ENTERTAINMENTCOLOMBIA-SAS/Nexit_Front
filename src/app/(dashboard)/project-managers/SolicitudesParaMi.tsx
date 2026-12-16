"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, ShieldQuestion, X } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { RowAction } from "@/components/ui/Table";
import { haceCuanto } from "@/lib/format";
import { solicitudesEliminacionApi } from "@/services/api/solicitudes-eliminacion-service";
import { useUiStore } from "@/store/ui-store";
import type { SolicitudEliminacion } from "@/types/api";

/**
 * Solicitudes de eliminación de proyectos que esperan el visto bueno del director a cargo.
 *
 * Antes de esto no había ninguna pantalla para que el director las aprobara o rechazara: le llegaba
 * la notificación, pero la solicitud se quedaba para siempre en "Espera al gerente" y ni un
 * administrador podía decidirla. Solo se muestra cuando hay alguna.
 */
export function SolicitudesParaMi() {
  const pushToast = useUiStore((s) => s.pushToast);
  const [items, setItems] = useState<SolicitudEliminacion[]>([]);
  const [decision, setDecision] = useState<{ tipo: "aprobar" | "rechazar"; solicitud: SolicitudEliminacion } | null>(null);
  const [enviando, setEnviando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setItems(await solicitudesEliminacionApi.pendientesParaMi());
    } catch {
      // Sin la lista, la sección simplemente no aparece; el resto del panel sigue funcionando.
      setItems([]);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial
    void cargar();
  }, [cargar]);

  async function decidir(comentario: string) {
    if (!decision) return;
    setEnviando(true);
    try {
      if (decision.tipo === "aprobar") {
        await solicitudesEliminacionApi.aprobarComoGerente(decision.solicitud.id);
        pushToast("Aprobada. Ahora la revisa un administrador.", "success");
      } else {
        await solicitudesEliminacionApi.rechazarComoGerente(decision.solicitud.id, { comentario: comentario.trim() || null });
        pushToast("Solicitud rechazada", "success");
      }
      setItems((prev) => prev.filter((s) => s.id !== decision.solicitud.id));
      setDecision(null);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : "No se pudo completar la acción", "danger");
      void cargar();
    } finally {
      setEnviando(false);
    }
  }

  if (items.length === 0) return null;
  const nombreDe = (s: SolicitudEliminacion) => s.entidadNombre || "un proyecto";

  return (
    <section
      aria-label="Solicitudes que esperan tu aprobación"
      className="overflow-hidden rounded-[var(--radius-lg)] border border-amber/40 bg-surface shadow-[0_1px_3px_rgba(12,12,12,.04)]"
    >
      <div className="flex items-center gap-2 border-b border-border bg-amber-light px-5 py-3">
        <ShieldQuestion size={16} strokeWidth={1.8} className="text-amber" />
        <h2 className="text-[14px] font-semibold">
          {items.length === 1 ? "1 solicitud espera tu aprobación" : `${items.length} solicitudes esperan tu aprobación`}
        </h2>
      </div>
      <ul>
        {items.map((s) => (
          <li key={s.id} className="flex items-center gap-3 border-b border-divider px-5 py-3 last:border-b-0">
            <div className="min-w-0 flex-1">
              <div className="truncate text-[14px] font-medium">Eliminar el proyecto {nombreDe(s)}</div>
              <div className="truncate text-[12px] text-text-3">
                {s.motivo ? `Motivo: ${s.motivo}` : "Sin motivo"} · {haceCuanto(s.createdAt)}
              </div>
            </div>
            <RowAction label={`Aprobar la eliminación de ${nombreDe(s)}`} onClick={() => setDecision({ tipo: "aprobar", solicitud: s })}>
              <Check size={13} strokeWidth={2} />
            </RowAction>
            <RowAction
              label={`Rechazar la eliminación de ${nombreDe(s)}`}
              tone="danger"
              onClick={() => setDecision({ tipo: "rechazar", solicitud: s })}
            >
              <X size={13} strokeWidth={2} />
            </RowAction>
          </li>
        ))}
      </ul>

      <ConfirmDialog
        open={decision !== null}
        loading={enviando}
        onClose={() => setDecision(null)}
        onConfirm={(comentario) => void decidir(comentario)}
        title={decision?.tipo === "aprobar" ? "Aprobar la eliminación" : "Rechazar la solicitud"}
        confirmLabel={decision?.tipo === "aprobar" ? "Sí, aprobar" : "Sí, rechazar"}
        tone="neutral"
        comentario={decision?.tipo === "rechazar" ? "Comentario para quien la solicitó (opcional)" : undefined}
      >
        {decision?.tipo === "aprobar" ? (
          <>
            Das tu visto bueno para eliminar <strong className="text-text">{nombreDe(decision.solicitud)}</strong>. Todavía no se
            borra nada: un administrador toma la decisión final.
          </>
        ) : (
          <>
            La solicitud para eliminar <strong className="text-text">{decision ? nombreDe(decision.solicitud) : ""}</strong> se
            cierra y el proyecto se queda. A quien la pidió le llega un aviso.
          </>
        )}
      </ConfirmDialog>
    </section>
  );
}
