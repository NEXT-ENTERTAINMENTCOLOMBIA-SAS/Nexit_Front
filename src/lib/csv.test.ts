import { describe, expect, it } from "vitest";
import { parseCSVFirstRow } from "./csv";

describe("parseCSVFirstRow", () => {
  it("lee encabezados y la primera fila", () => {
    expect(parseCSVFirstRow("Nombre,Ciudad\nVitalis,Medellín\nOtro,Cali")).toEqual({ Nombre: "Vitalis", Ciudad: "Medellín" });
  });
  it("respeta comillas, comas y comillas dobles dentro de un valor", () => {
    expect(parseCSVFirstRow('Nombre,Nota\n"Pérez, Ana","Dijo ""hola"""')).toEqual({ Nombre: "Pérez, Ana", Nota: 'Dijo "hola"' });
  });
  it("ignora la marca BOM de Excel, los \\r y las líneas vacías", () => {
    expect(parseCSVFirstRow("﻿Nombre\r\n\r\nVitalis\r\n")).toEqual({ Nombre: "Vitalis" });
  });
  it("sin fila de datos devuelve null", () => {
    expect(parseCSVFirstRow("Nombre,Ciudad")).toBeNull();
    expect(parseCSVFirstRow("")).toBeNull();
  });
  it("una fila con menos columnas deja las faltantes vacías", () => {
    expect(parseCSVFirstRow("A,B,C\n1")).toEqual({ A: "1", B: "", C: "" });
  });
});
