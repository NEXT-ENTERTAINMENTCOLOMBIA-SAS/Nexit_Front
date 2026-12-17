import { describe, expect, it } from "vitest";
import { aplicarEnLote, sinMetadatos, valoresPrevios } from "./cambio-rapido";

describe("cambios rápidos", () => {
  it("sinMetadatos quita id, fechas y los campos extra de solo lectura", () => {
    const r = { id: "1", createdAt: "x", updatedAt: "y", nombre: "A", version: 3, colaboradores: [] };
    expect(sinMetadatos(r, ["colaboradores"] as const)).toEqual({ nombre: "A", version: 3 });
  });

  it("valoresPrevios guarda solo lo que va a cambiar", () => {
    expect(valoresPrevios({ estadoId: "a", gerenteId: null, nombre: "P" }, { estadoId: "b" })).toEqual({ estadoId: "a" });
  });

  it("aplicarEnLote sigue con el resto si uno falla", async () => {
    const r = await aplicarEnLote([1, 2, 3], async (n) => {
      if (n === 2) throw new Error("409");
      return n * 10;
    });
    expect(r.ok).toEqual([
      { antes: 1, despues: 10 },
      { antes: 3, despues: 30 },
    ]);
    expect(r.fallos.map((f) => f.item)).toEqual([2]);
  });
});
