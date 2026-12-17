/**
 * Cambios rápidos: actualizar uno o varios registros sin abrir su formulario (cambiar estado, asignar
 * Project Manager o proveedor) y poder deshacerlo desde el aviso. La API solo tiene PUT completo, así que
 * se manda el registro tal como está más los campos que cambian, con su `version` (si otra persona lo
 * guardó antes, el back responde 409 y se avisa en vez de pisarlo; ver lib/concurrency.ts).
 */

type ConMeta = { id: string; createdAt?: string; updatedAt?: string | null };

/** Quita lo que la API no recibe al editar (id, fechas de creación/edición y datos de solo lectura). */
export function sinMetadatos<T extends ConMeta, K extends string = never>(registro: T, extra: readonly K[] = []): Omit<T, "id" | "createdAt" | "updatedAt" | K> {
  const copia: Record<string, unknown> = { ...registro };
  for (const k of ["id", "createdAt", "updatedAt", ...extra]) delete copia[k];
  return copia as Omit<T, "id" | "createdAt" | "updatedAt" | K>;
}

/** Los valores que tenía el registro en los campos que se van a cambiar (para deshacer). */
export function valoresPrevios<T extends object>(registro: T, cambios: Partial<T>): Partial<T> {
  const previos: Partial<T> = {};
  for (const k of Object.keys(cambios) as (keyof T)[]) previos[k] = registro[k];
  return previos;
}

export interface ResultadoLote<T, R = T> {
  ok: { antes: T; despues: R }[];
  fallos: { item: T; error: unknown }[];
}

/**
 * Aplica `cambiosDe(item)` a cada registro, uno por uno (el back no tiene edición masiva). Un fallo no
 * detiene al resto: al final se sabe cuáles quedaron y cuáles no, para avisar con precisión.
 */
export async function aplicarEnLote<T, R = T>(items: T[], guardar: (item: T) => Promise<R>): Promise<ResultadoLote<T, R>> {
  const resultado: ResultadoLote<T, R> = { ok: [], fallos: [] };
  for (const item of items) {
    try {
      resultado.ok.push({ antes: item, despues: await guardar(item) });
    } catch (error) {
      resultado.fallos.push({ item, error });
    }
  }
  return resultado;
}
