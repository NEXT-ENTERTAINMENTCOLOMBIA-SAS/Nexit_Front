// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, renderHook } from "@testing-library/react";
import { readFilterState, writeFilterState } from "./use-filter-state";
import { clearFormDraft, readFormDraft, useFormDraftAutosave } from "./use-form-draft";
import { useTheme } from "./use-theme";

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

describe("filtros guardados en la sesión", () => {
  it("se leen como se guardaron", () => {
    writeFilterState("clientes", { estado: "Activo", vista: "table" });
    expect(readFilterState("clientes")).toEqual({ estado: "Activo", vista: "table" });
    expect(readFilterState("proveedores")).toBeNull();
  });
  it("un valor dañado no rompe la pantalla", () => {
    sessionStorage.setItem("nexit:filtros:clientes", "{no-json");
    expect(readFilterState("clientes")).toBeNull();
  });
});

describe("borrador de formulario", () => {
  afterEach(() => vi.useRealTimers());

  it("se guarda solo tras una pausa al escribir y se puede borrar", () => {
    vi.useFakeTimers();
    const { rerender } = renderHook(({ v }) => useFormDraftAutosave("cliente:nuevo", v, true), { initialProps: { v: { nombre: "Vi" } } });
    rerender({ v: { nombre: "Vitalis" } });
    expect(readFormDraft("cliente:nuevo")).toBeNull();
    act(() => vi.advanceTimersByTime(600));
    expect(readFormDraft("cliente:nuevo")).toEqual({ nombre: "Vitalis" });
    clearFormDraft("cliente:nuevo");
    expect(readFormDraft("cliente:nuevo")).toBeNull();
  });

  it("apagado o sin clave no guarda nada", () => {
    vi.useFakeTimers();
    renderHook(() => useFormDraftAutosave("x", { a: 1 }, false));
    renderHook(() => useFormDraftAutosave(null, { a: 1 }, true));
    act(() => vi.advanceTimersByTime(1000));
    expect(localStorage.length).toBe(0);
  });
});

describe("modo oscuro", () => {
  function Prueba() {
    const { tema, alternar } = useTheme();
    return <button onClick={alternar}>{tema}</button>;
  }

  it("alterna, lo aplica a la página y lo recuerda", () => {
    const { getByRole } = render(<Prueba />);
    expect(getByRole("button")).toHaveTextContent("light");
    act(() => getByRole("button").click());
    expect(getByRole("button")).toHaveTextContent("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem("nexit:tema")).toBe("dark");
    act(() => getByRole("button").click());
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("arranca en oscuro si la página ya lo tenía puesto", () => {
    document.documentElement.dataset.theme = "dark";
    const { getByRole } = render(<Prueba />);
    expect(getByRole("button")).toHaveTextContent("dark");
  });
});
