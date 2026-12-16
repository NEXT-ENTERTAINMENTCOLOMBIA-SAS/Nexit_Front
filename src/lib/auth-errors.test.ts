import { describe, expect, it } from "vitest";
import { normalizarCodigo, traducirErrorAuth } from "./auth-errors";

describe("traducirErrorAuth", () => {
  it("traduce por código estable de Supabase", () => {
    expect(traducirErrorAuth({ code: "invalid_credentials", message: "Invalid login credentials" })).toBe(
      "Correo o contraseña incorrectos.",
    );
  });

  it("traduce por texto cuando no viene código", () => {
    expect(traducirErrorAuth({ message: "Token has expired or is invalid" })).toMatch(/venció/);
  });

  it("conserva los segundos de espera del límite de envío", () => {
    expect(
      traducirErrorAuth({ message: "For security purposes, you can only request this after 42 seconds." }),
    ).toBe("Por seguridad, espera 42 segundos antes de pedir otro código.");
  });

  it("nunca devuelve el texto en inglés si no lo reconoce", () => {
    expect(traducirErrorAuth({ message: "Something odd happened" })).not.toMatch(/odd/);
  });

  it("tolera null", () => {
    expect(traducirErrorAuth(null)).toMatch(/inesperado/);
  });
});

describe("normalizarCodigo", () => {
  it("quita espacios del código pegado", () => {
    expect(normalizarCodigo(" 123 456 ")).toBe("123456");
  });
});
