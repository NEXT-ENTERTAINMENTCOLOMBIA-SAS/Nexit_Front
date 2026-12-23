import { describe, expect, it } from "vitest";
import { coincide } from "./buscar";

describe("coincide", () => {
  it("no distingue tildes ni mayúsculas, en los dos sentidos", () => {
    expect(coincide("mexico", ["México"])).toBe(true);
    expect(coincide("BOGOTÁ", ["Bogota D.C."])).toBe(true);
  });
  it("busca en cualquiera de los valores y tolera vacíos", () => {
    expect(coincide("catering", [null, undefined, "Catering y F&B"])).toBe(true);
    expect(coincide("audio", [null, "Catering"])).toBe(false);
    expect(coincide("  ", [null])).toBe(true);
  });
});
