/** Dinero (2026-10-05): antes los valores eran texto libre; ahora son número + moneda. */

export const MONEDAS = ["COP", "USD", "EUR", "MXN"] as const;
export type Moneda = (typeof MONEDAS)[number];

/**
 * En México los miles van con coma y los decimales con punto ("1,500,000.50"), al revés que en Colombia.
 * Antes el campo solo entendía el formato colombiano: escribir 1,500,000 en MXN se guardaba como 1,50.
 */
const usaFormatoMexicano = (moneda: string) => moneda === "MXN";

/** Formatea un monto para mostrarlo: "$ 1.500.000" (COP) o "US$ 1.200,50". Devuelve "—" si no hay monto. */
export function formatMoney(monto?: number | null, moneda: string = "COP"): string {
  if (monto == null || Number.isNaN(monto)) return "—";
  const codigo = (MONEDAS as readonly string[]).includes(moneda) ? moneda : "COP";
  return new Intl.NumberFormat(usaFormatoMexicano(codigo) ? "es-MX" : "es-CO", {
    style: "currency",
    currency: codigo,
    // "MXN 1,500,000.00" y no "$": sin el código se confundiría con pesos colombianos.
    currencyDisplay: codigo === "MXN" ? "code" : "symbol",
    maximumFractionDigits: codigo === "COP" ? 0 : 2,
  }).format(monto);
}

/**
 * Convierte lo que escribe la persona a un texto numérico limpio con punto decimal ("1500000.5").
 * Acepta solo dígitos y UN separador decimal: la coma (formato es-CO, el punto son miles y se ignora) o,
 * en pesos mexicanos, el punto (y la coma son miles).
 * Máximo 2 decimales.
 */
export function limpiarMonto(entrada: string, moneda: string = "COP"): string {
  const mx = usaFormatoMexicano(moneda);
  const soloValidos = entrada.replace(mx ? /[^\d.]/g : /[^\d,]/g, "");
  const [entero, ...resto] = soloValidos.split(mx ? "." : ",");
  const enteroLimpio = entero.replace(/^0+(?=\d)/, "");
  if (resto.length === 0) return enteroLimpio;
  return `${enteroLimpio || "0"}.${resto.join("").slice(0, 2)}`;
}

/** Texto limpio ("1500000.5") → lo que se ve en el campo ("1.500.000,5", o "1,500,000.5" en MXN). */
export function mostrarMonto(limpio: string, moneda: string = "COP"): string {
  if (!limpio) return "";
  const [entero, decimal] = limpio.split(".");
  const [miles, coma] = usaFormatoMexicano(moneda) ? [",", "."] : [".", ","];
  const conMiles = entero.replace(/\B(?=(\d{3})+(?!\d))/g, miles);
  return decimal !== undefined ? `${conMiles}${coma}${decimal}` : conMiles;
}

/** Texto limpio → número para enviar a la API (null si está vacío). */
export function montoANumero(limpio: string): number | null {
  if (!limpio.trim()) return null;
  const n = Number(limpio);
  return Number.isFinite(n) ? n : null;
}

/** Número de la API → texto limpio para el formulario. */
export function numeroAMonto(valor?: number | null): string {
  return valor == null ? "" : String(valor);
}
