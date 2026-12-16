import { describe, expect, it } from "vitest";
import { descripcionHistorial } from "./historial";
import type { HistorialCambio } from "@/types/api";

const h = (x: Partial<HistorialCambio>) => ({ accion: "edicion", ...x }) as HistorialCambio;

describe("descripcionHistorial", () => {
  it("creación y eliminación", () => {
    expect(descripcionHistorial(h({ accion: "creacion" }))).toBe("creó el registro");
    expect(descripcionHistorial(h({ accion: "eliminacion" }))).toBe("eliminó el registro");
  });
  it("un campo cambiado muestra antes y después, y 'vacío' si no había valor", () => {
    expect(descripcionHistorial(h({ campo: "Estado", valorAnterior: "Prospecto", valorNuevo: "Activo" }))).toBe('cambió Estado: "Prospecto" → "Activo"');
    expect(descripcionHistorial(h({ campo: "Correo", valorAnterior: " ", valorNuevo: null }))).toBe("cambió Correo: vacío → vacío");
  });
  it("una edición sin campo", () => {
    expect(descripcionHistorial(h({}))).toBe("editó el registro");
  });
});
