import { describe, expect, it, vi } from "vitest";

// api-client importa el cliente de Supabase, que exige variables de entorno: acá no hace falta.
vi.mock("./supabase-client", () => ({ supabase: {} }));
import { ApiError } from "@/lib/api-client";
import { esConflictoDeEdicion } from "./concurrency";

describe("esConflictoDeEdicion", () => {
  it("reconoce el código del backend", () => {
    expect(esConflictoDeEdicion(new ApiError(409, "x", undefined, undefined, "conflicto_edicion"))).toBe(true);
  });

  it("reconoce el mensaje anterior sin código", () => {
    expect(
      esConflictoDeEdicion(new ApiError(409, "Otra persona modificó este registro mientras lo editabas. Recarga los datos e inténtalo de nuevo.")),
    ).toBe(true);
  });

  it("no confunde otros 409 (registro duplicado)", () => {
    expect(esConflictoDeEdicion(new ApiError(409, "El registro ya existe o entra en conflicto con uno existente."))).toBe(false);
  });

  it("ignora errores que no son 409", () => {
    expect(esConflictoDeEdicion(new ApiError(400, "Otra persona modificó"))).toBe(false);
    expect(esConflictoDeEdicion(new Error("boom"))).toBe(false);
  });
});
