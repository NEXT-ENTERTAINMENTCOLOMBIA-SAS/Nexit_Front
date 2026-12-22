import { describe, expect, it } from "vitest";
import { puntuacionCalculada, puntuacionDe } from "./puntuacion";

describe("puntuación del proveedor", () => {
  it("manda el promedio de los proyectos sobre las estrellas puestas a mano", () => {
    expect(puntuacionDe({ score: 2, scoreProyectos: 4.5 })).toBe(4.5);
    expect(puntuacionCalculada({ score: 2, scoreProyectos: 4.5 })).toBe(true);
  });
  it("sin calificaciones en proyectos usa las puestas a mano, o nada", () => {
    expect(puntuacionDe({ score: 3, scoreProyectos: null })).toBe(3);
    expect(puntuacionDe({})).toBeNull();
    expect(puntuacionCalculada({ score: 3 })).toBe(false);
  });
});
