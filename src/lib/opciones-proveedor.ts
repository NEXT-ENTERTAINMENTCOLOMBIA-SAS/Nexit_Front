/**
 * Presupuesto y cobertura de un proveedor: la base solo acepta estos textos exactos (CHECK en Nexit_Back,
 * ver Nexit.Core/Constants/OpcionesProveedor.cs). El formulario mandaba "$ Bajo (< 20k)" con un espacio de más
 * y la cobertura como texto libre, y el guardado fallaba con "restricción de datos".
 */
export const PRESUPUESTOS = ["$ Bajo (<20k)", "$$ Medio (20k–100k)", "$$$ Alto (100k–500k)", "$$$$ Premium (>500k)"] as const;
export const COBERTURAS = ["Solo ciudad", "Regional", "Nacional", "Internacional"] as const;

const clave = (texto: string) => texto.normalize("NFD").replace(/[\u0300-\u036f\s]/g, "").replace(/[–—]/g, "-").toLowerCase();

const buscar = (opciones: readonly string[], texto?: string | null) =>
  (texto && opciones.find((o) => clave(o) === clave(texto))) || null;

/** Devuelve la opción oficial aunque cambien espacios, mayúsculas o guiones; null si no corresponde a ninguna. */
export const normalizarPresupuesto = (texto?: string | null) => buscar(PRESUPUESTOS, texto);

export const normalizarCobertura = (texto?: string | null) =>
  texto && clave(texto) === "solosuciudad" ? COBERTURAS[0] : buscar(COBERTURAS, texto);
