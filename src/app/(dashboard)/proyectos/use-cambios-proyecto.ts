"use client";

import { useCallback } from "react";
import { aplicarEnLote, sinMetadatos, valoresPrevios } from "@/lib/cambio-rapido";
import { esConflictoDeEdicion } from "@/lib/concurrency";
import { textos } from "@/lib/textos";
import { proyectosApi } from "@/services/api/proyectos-service";
import { useUiStore } from "@/store/ui-store";
import type { Proyecto, ProyectoInput } from "@/types/api";

type Cambios = Partial<ProyectoInput>;

function guardar(p: Proyecto, cambios: Cambios): Promise<Proyecto> {
  return proyectosApi.update(p.id, { ...sinMetadatos(p), ...cambios } as ProyectoInput);
}

/**
 * Cambia uno o varios proyectos sin abrir su formulario (estado, Project Manager, proveedor, pago) y
 * deja «Deshacer» en el aviso (también con Ctrl+Z). Se usa en la tabla, el tablero e Inicio.
 *
 * `alTerminar` recibe los proyectos ya guardados (con su nueva `version`) para que la pantalla los
 * actualice sin recargar todo; si algo falló, la pantalla debería recargar.
 */
export function useCambiosProyecto(alTerminar: (guardados: Proyecto[], huboFallos: boolean) => void) {
  const pushToast = useUiStore((s) => s.pushToast);

  return useCallback(
    async (proyectos: Proyecto[], cambiosDe: (p: Proyecto) => Cambios, mensaje: (n: number) => string) => {
      const r = await aplicarEnLote(proyectos, (p) => guardar(p, cambiosDe(p)));
      const guardados = r.ok.map((x) => x.despues);

      if (r.ok.length > 0) {
        pushToast(mensaje(r.ok.length), "success", {
          label: textos.comun.deshacer,
          onClick: () => {
            void (async () => {
              const vuelta = await aplicarEnLote(r.ok, ({ antes, despues }) => guardar(despues, valoresPrevios(antes as ProyectoInput, cambiosDe(antes))));
              if (vuelta.fallos.length > 0) pushToast(textos.comun.noSePudoGuardar, "danger");
              else pushToast(textos.comun.cambioDeshecho, "info");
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
      alTerminar(guardados, r.fallos.length > 0);
      return r;
    },
    [alTerminar, pushToast],
  );
}
