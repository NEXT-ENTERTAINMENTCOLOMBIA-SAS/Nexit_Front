import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useUiStore } from "./ui-store";

describe("avisos (toasts)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useUiStore.setState({ toasts: [] });
  });
  afterEach(() => vi.useRealTimers());

  it("se agregan con su tipo (info por defecto) y desaparecen solos", () => {
    useUiStore.getState().pushToast("Guardado", "success");
    useUiStore.getState().pushToast("Ojo");
    expect(useUiStore.getState().toasts.map((t) => [t.message, t.variant])).toEqual([["Guardado", "success"], ["Ojo", "info"]]);
    vi.advanceTimersByTime(2800);
    expect(useUiStore.getState().toasts).toEqual([]);
  });

  it("se pueden cerrar a mano uno por uno", () => {
    useUiStore.getState().pushToast("A");
    useUiStore.getState().pushToast("B");
    const [a] = useUiStore.getState().toasts;
    useUiStore.getState().dismissToast(a.id);
    expect(useUiStore.getState().toasts.map((t) => t.message)).toEqual(["B"]);
  });
});

describe("avisos con Deshacer", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useUiStore.setState({ toasts: [] });
  });
  afterEach(() => vi.useRealTimers());

  it("duran más que un aviso normal para dar tiempo de deshacer", () => {
    useUiStore.getState().pushToast("Movido", "success", { label: "Deshacer", onClick: () => {} });
    vi.advanceTimersByTime(2800);
    expect(useUiStore.getState().toasts).toHaveLength(1);
    vi.advanceTimersByTime(3200);
    expect(useUiStore.getState().toasts).toEqual([]);
  });

  it("Ctrl+Z ejecuta la acción del aviso más reciente que tenga una y lo cierra", () => {
    const primera = vi.fn();
    const segunda = vi.fn();
    useUiStore.getState().pushToast("Uno", "success", { label: "Deshacer", onClick: primera });
    useUiStore.getState().pushToast("Dos", "success", { label: "Deshacer", onClick: segunda });
    useUiStore.getState().pushToast("Sin acción");
    expect(useUiStore.getState().ejecutarUltimaAccion()).toBe(true);
    expect(segunda).toHaveBeenCalledOnce();
    expect(primera).not.toHaveBeenCalled();
    expect(useUiStore.getState().toasts.map((t) => t.message)).toEqual(["Uno", "Sin acción"]);
  });

  it("sin avisos con acción no hace nada", () => {
    useUiStore.getState().pushToast("Normal");
    expect(useUiStore.getState().ejecutarUltimaAccion()).toBe(false);
  });
});
