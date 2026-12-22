import type { Proveedor } from "@/types/api";

type ConPuntuacion = Pick<Proveedor, "score" | "scoreProyectos">;

/** Campos de solo lectura que calcula el back; no se mandan al guardar un proveedor. */
export const CAMPOS_PUNTUACION = ["scoreProyectos", "proyectosCalificados"] as const;

/** ¿Las estrellas salen de los proyectos? Entonces no se editan a mano. */
export function puntuacionCalculada(p: ConPuntuacion): boolean {
  return typeof p.scoreProyectos === "number";
}

/** Estrellas vigentes: el promedio de los proyectos o, si nadie lo ha calificado ahí, las puestas a mano. */
export function puntuacionDe(p: ConPuntuacion): number | null {
  return p.scoreProyectos ?? p.score ?? null;
}
