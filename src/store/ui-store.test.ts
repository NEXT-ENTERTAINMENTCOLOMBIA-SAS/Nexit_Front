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
