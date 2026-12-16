import { describe, expect, it } from "vitest";
import { validatePassword } from "./password-policy";

describe("validatePassword", () => {
  it.each([
    ["Corta1!", "Debe tener al menos 10 caracteres."],
    ["SINMINUSCULA1!", "Debe incluir al menos una letra minúscula."],
    ["sinmayuscula1!", "Debe incluir al menos una letra mayúscula."],
    ["SinNumeros!!", "Debe incluir al menos un número."],
    ["SinSimbolo123", "Debe incluir al menos un símbolo (ej. ! @ # $ %)."],
  ])("%s -> %s", (clave, mensaje) => {
    expect(validatePassword(clave, clave)).toBe(mensaje);
  });
  it("pide que las dos coincidan", () => {
    expect(validatePassword("Segura-2026!", "Segura-2026?")).toBe("Las dos contraseñas no coinciden.");
  });
  it("acepta una contraseña que cumple todo", () => {
    expect(validatePassword("Segura-2026!", "Segura-2026!")).toBeNull();
  });
});
