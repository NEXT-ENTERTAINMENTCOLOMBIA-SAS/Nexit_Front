import { describe, expect, it } from "vitest";
import { normalizarCobertura, normalizarPresupuesto } from "./opciones-proveedor";

describe("opciones de proveedor", () => {
  it("reconoce el presupuesto como lo mandaba el formulario anterior", () => {
    expect(normalizarPresupuesto("$ Bajo (< 20k)")).toBe("$ Bajo (<20k)");
    expect(normalizarPresupuesto("$$$$ Premium (> 500k)")).toBe("$$$$ Premium (>500k)");
    expect(normalizarPresupuesto("$$ medio (20k-100k)")).toBe("$$ Medio (20k–100k)");
  });
  it("reconoce la cobertura escrita a mano", () => {
    expect(normalizarCobertura("nacional ")).toBe("Nacional");
    expect(normalizarCobertura("Solo su ciudad")).toBe("Solo ciudad");
  });
  it("lo vacío o desconocido queda sin definir", () => {
    expect(normalizarPresupuesto("")).toBeNull();
    expect(normalizarPresupuesto("50 millones")).toBeNull();
    expect(normalizarCobertura(undefined)).toBeNull();
  });
});
