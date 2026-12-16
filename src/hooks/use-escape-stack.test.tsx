// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { useCerrarConEscape } from "./use-escape-stack";

/**
 * Con un formulario abierto encima de un detalle, Escape debe cerrar solo el de arriba; y si un
 * control ya usó la tecla (un desplegable abierto), no debe cerrar nada más.
 */
function Capa({ open, onClose }: { open: boolean; onClose: () => void }) {
  useCerrarConEscape(open, onClose);
  return null;
}

describe("useCerrarConEscape", () => {
  it("cierra solo la capa de arriba", () => {
    const cerrarDetalle = vi.fn();
    const cerrarFormulario = vi.fn();
    render(
      <>
        <Capa open onClose={cerrarDetalle} />
        <Capa open onClose={cerrarFormulario} />
      </>,
    );
    fireEvent.keyDown(window, { key: "Escape" });
    expect(cerrarFormulario).toHaveBeenCalledTimes(1);
    expect(cerrarDetalle).not.toHaveBeenCalled();
  });

  it("al cerrarse la de arriba, el siguiente Escape cierra la de abajo", () => {
    const cerrarDetalle = vi.fn();
    const { rerender } = render(
      <>
        <Capa open onClose={cerrarDetalle} />
        <Capa open onClose={() => {}} />
      </>,
    );
    rerender(
      <>
        <Capa open onClose={cerrarDetalle} />
        <Capa open={false} onClose={() => {}} />
      </>,
    );
    fireEvent.keyDown(window, { key: "Escape" });
    expect(cerrarDetalle).toHaveBeenCalledTimes(1);
  });

  it("no cierra si otro control ya usó la tecla", () => {
    const cerrar = vi.fn();
    render(<Capa open onClose={cerrar} />);
    const evento = new KeyboardEvent("keydown", { key: "Escape", cancelable: true });
    evento.preventDefault();
    window.dispatchEvent(evento);
    expect(cerrar).not.toHaveBeenCalled();
  });

  it("ignora otras teclas y capas cerradas", () => {
    const cerrar = vi.fn();
    render(<Capa open={false} onClose={cerrar} />);
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.keyDown(window, { key: "Enter" });
    expect(cerrar).not.toHaveBeenCalled();
  });
});
