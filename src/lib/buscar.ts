/** Texto para comparar en los buscadores: sin tildes ni mayúsculas («mexico» encuentra «México»). */
export function paraBuscar(texto: string | null | undefined): string {
  return (texto ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

/** ¿Alguno de los valores contiene lo escrito? Una búsqueda vacía coincide con todo. */
export function coincide(busqueda: string, valores: (string | null | undefined)[]): boolean {
  const q = paraBuscar(busqueda);
  return !q || valores.some((v) => paraBuscar(v).includes(q));
}
