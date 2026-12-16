import { ApiError } from "@/lib/api-client";

/**
 * Ediciones simultáneas (control de concurrencia optimista). Clientes, proveedores y proyectos
 * traen un número `version` del backend; el formulario de edición lo devuelve al guardar. Si
 * mientras tanto otra persona guardó cambios en el mismo registro, la versión ya no coincide y el
 * backend responde 409 con `codigo: "conflicto_edicion"`. Antes ganaba el último en guardar, sin
 * aviso, y los cambios de la otra persona se perdían en silencio.
 */
export const CODIGO_CONFLICTO_EDICION = "conflicto_edicion";

export function esConflictoDeEdicion(error: unknown): boolean {
  if (!(error instanceof ApiError) || error.statusCode !== 409) return false;
  if (error.codigo === CODIGO_CONFLICTO_EDICION) return true;
  // Respaldo: el backend ya traducía DbUpdateConcurrencyException a este mensaje antes de tener el código.
  return /otra persona modific/i.test(error.message);
}
