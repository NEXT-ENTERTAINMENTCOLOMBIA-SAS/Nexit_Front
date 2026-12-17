"use client";

import { useCallback } from "react";
import { aplicarEnLote, valoresPrevios } from "@/lib/cambio-rapido";
import { esConflictoDeEdicion } from "@/lib/concurrency";
import { textos } from "@/lib/textos";
import { useUiStore } from "@/store/ui-store";

/**
 * Cambia uno o varios registros sin abrir su formulario y deja «Deshacer» en el aviso (también Ctrl+Z).
 * `guardar(registro, cambios)` hace el PUT completo con los cambios encima; `alTerminar` recibe los
 * registros ya guardados (con su nueva `version`) para que la pantalla se actualice sin recargar todo.
 */
export function useCambiosRapidos<T extends { id: string; nombre: string }, C extends object>(
  guardar: (registro: T, cambios: C) => Promise<T>,
  alTerminar: (guardados: T[], huboFallos: boolean) => void,
) {
  const pushToast = useUiStore((s) => s.pushToast);

  return useCallback(
    async (registros: T[], cambiosDe: (r: T) => C, mensaje: (n: number) => string) => {
      const r = await aplicarEnLote(registros, (x) => guardar(x, cambiosDe(x)));

      if (r.ok.length > 0) {
        pushToast(mensaje(r.ok.length), "success", {
          label: textos.comun.deshacer,
          onClick: () => {
            void (async () => {
              const vuelta = await aplicarEnLote(r.ok, ({ antes, despues }) => guardar(despues, valoresPrevios(antes as unknown as C, cambiosDe(antes)) as C));
              pushToast(vuelta.fallos.length > 0 ? textos.comun.noSePudoGuardar : textos.comun.cambioDeshecho, vuelta.fallos.length > 0 ? "danger" : "info");
              alTerminar(vuelta.ok.map((x) => x.despues), vuelta.fallos.length > 0);
            })();
          },
        });
      }
      if (r.fallos.length > 0) {
        const primero = r.fallos[0];
        if (esConflictoDeEdicion(primero.error)) pushToast(textos.comun.conflicto(primero.item.nombre), "info");
        else pushToast(primero.error instanceof Error ? primero.error.message : textos.comun.noSePudoGuardar, "danger");
      }
      alTerminar(r.ok.map((x) => x.despues), r.fallos.length > 0);
      return r;
    },
    [alTerminar, guardar, pushToast],
  );
}
