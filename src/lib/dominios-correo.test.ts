import { describe, expect, it } from "vitest";
import { esDominioPermitido, mensajeDominioNoPermitido } from "./dominios-correo";

describe("esDominioPermitido", () => {
  it("acepta el dominio de la agencia sin importar mayúsculas ni espacios", () => {
    expect(esDominioPermitido("  Ana@AgenciaNextMkt.com ")).toBe(true);
  });
  it.each(["ana@gmail.com", "ana", "", "ana@agencianextmkt.com.co", "ana@sub.agencianextmkt.com"])("rechaza %s", (correo) => {
    expect(esDominioPermitido(correo)).toBe(false);
  });
  it("el mensaje nombra el dominio", () => {
    expect(mensajeDominioNoPermitido()).toBe("Solo se permiten correos del dominio @agencianextmkt.com.");
  });
});
