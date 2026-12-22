"use client";

import { useCambiosRapidos } from "@/hooks/use-cambios-rapidos";
import { sinMetadatos } from "@/lib/cambio-rapido";
import { proyectosApi } from "@/services/api/proyectos-service";
import type { Proyecto, ProyectoInput } from "@/types/api";

function guardar(p: Proyecto, cambios: Partial<ProyectoInput>): Promise<Proyecto> {
  return proyectosApi.update(p.id, { ...sinMetadatos(p, ["calificacionesProveedores"] as const), ...cambios } as ProyectoInput);
}

/**
 * Cambia uno o varios proyectos sin abrir su formulario (estado, Project Manager, proveedor, pago) y
 * deja «Deshacer» en el aviso. Se usa en la tabla, el tablero e Inicio.
 */
export function useCambiosProyecto(alTerminar: (guardados: Proyecto[], huboFallos: boolean) => void) {
  return useCambiosRapidos<Proyecto, Partial<ProyectoInput>>(guardar, alTerminar);
}
