import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { File as FileIcon, Link2 } from "lucide-react";
import { fileIcon, fmtDateLong, fmtDateShort, fmtSize, haceCuanto, inicialesPersona, initials } from "./format";

describe("inicialesPersona", () => {
  it("usa la primera letra del nombre y del apellido", () => {
    expect(inicialesPersona("ana maría", "pérez gómez")).toBe("AP");
  });
  it("con solo un dato toma dos letras; sin datos, ?", () => {
    expect(inicialesPersona("Laura", "")).toBe("LA");
    expect(inicialesPersona(null, "  ")).toBe("?");
  });
});

describe("initials", () => {
  it("toma hasta dos palabras", () => {
    expect(initials("  Grupo   Vitalis Salud ")).toBe("GV");
    expect(initials("x")).toBe("X");
  });
});

describe("fmtSize", () => {
  it("elige la unidad", () => {
    expect(fmtSize(undefined)).toBe("");
    expect(fmtSize(500)).toBe("500 B");
    expect(fmtSize(2048)).toBe("2.0 KB");
    expect(fmtSize(5 * 1048576)).toBe("5.0 MB");
  });
});

describe("fileIcon", () => {
  it("los enlaces llevan ícono de enlace y lo desconocido el genérico", () => {
    expect(fileIcon("x", "link")).toBe(Link2);
    expect(fileIcon("archivo.zzz", "file")).toBe(FileIcon);
  });
});

describe("fechas", () => {
  it("sin fecha devuelven una raya", () => {
    expect(fmtDateLong(undefined)).toBe("—");
    expect(fmtDateShort("")).toBe("—");
  });
  it("no se corren un día por la zona horaria", () => {
    expect(fmtDateLong("2026-12-01")).toMatch(/^01 de diciembre de 2026$/);
  });
});

describe("haceCuanto", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-15T12:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  it.each([
    ["2026-12-15T11:59:40Z", "hace un momento"],
    ["2026-12-15T11:45:00Z", "hace 15 min"],
    ["2026-12-15T11:00:00Z", "hace 1 hora"],
    ["2026-12-15T07:00:00Z", "hace 5 horas"],
    ["2026-12-14T10:00:00Z", "ayer"],
    ["2026-12-10T12:00:00Z", "hace 5 días"],
    ["2026-11-10T12:00:00Z", "hace un mes"],
    ["2026-06-10T12:00:00Z", "hace 6 meses"],
    // Si el reloj del equipo va atrasado, no debe decir "hace -3 min".
    ["2026-12-15T12:03:00Z", "hace un momento"],
  ])("%s -> %s", (iso, texto) => {
    expect(haceCuanto(iso)).toBe(texto);
  });
});
