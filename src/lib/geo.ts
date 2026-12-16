/** 2-letter code used for the country badge chip (replaces flag emoji). */
export function countryCode(pais: string | undefined): "CO" | "MX" | "US" | "OTHER" {
  if (pais === "Colombia") return "CO";
  if (pais === "México") return "MX";
  if (pais === "Estados Unidos") return "US";
  return "OTHER";
}
