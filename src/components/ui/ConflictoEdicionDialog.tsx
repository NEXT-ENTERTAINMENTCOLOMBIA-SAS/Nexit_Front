"use client";

import { Users } from "lucide-react";
import { Modal } from "./Modal";
import { Button } from "./primitives";

/**
 * Aviso de edición simultánea (ver src/lib/concurrency.ts): alguien más guardó cambios en este
 * registro mientras la persona lo tenía abierto en el formulario. Se le deja decidir en vez de
 * pisar los cambios ajenos sin avisar:
 *  - "Ver los cambios": descarta lo suyo y muestra la versión que quedó guardada.
 *  - "Guardar mis cambios": reemplaza la versión de la otra persona, sabiendo que lo hace.
 *  - "Seguir editando": cierra el aviso y deja el formulario tal cual (por ejemplo, para copiar algo).
 */
export function ConflictoEdicionDialog({
  open,
  entidad,
  nombre,
  loading = false,
  onVerCambios,
  onGuardarIgual,
  onClose,
}: {
  open: boolean;
  /** "cliente", "proveedor", "proyecto". */
  entidad: string;
  nombre?: string;
  loading?: boolean;
  onVerCambios: () => void;
  onGuardarIgual: () => void;
  onClose: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={() => !loading && onClose()}
      title="Alguien más editó este registro"
      maxWidth={500}
      elevated
      footer={
        <>
          <Button onClick={onClose} disabled={loading}>
            Seguir editando
          </Button>
          <Button onClick={onVerCambios} disabled={loading}>
            Ver los cambios
          </Button>
          <Button variant="primary" onClick={onGuardarIgual} disabled={loading}>
            {loading ? "Un momento…" : "Guardar mis cambios"}
          </Button>
        </>
      }
    >
      <div className="flex gap-3.5">
        <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-amber-light text-amber">
          <Users size={18} strokeWidth={2} />
        </span>
        <div className="flex-1 text-[13px] leading-[1.55] text-text-2">
          Mientras tenías abierto {nombre ? <strong className="text-text">{nombre}</strong> : `este ${entidad}`}, otra persona
          guardó cambios en él. Tus cambios todavía no se guardaron.
          <ul className="mt-2.5 list-disc space-y-1 pl-4">
            <li>
              <strong className="text-text">Ver los cambios</strong>: descarta lo que escribiste y muestra la versión actual.
            </li>
            <li>
              <strong className="text-text">Guardar mis cambios</strong>: reemplaza lo que guardó la otra persona con lo tuyo.
            </li>
          </ul>
        </div>
      </div>
    </Modal>
  );
}
