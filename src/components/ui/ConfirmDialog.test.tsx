// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ConfirmDialog } from "./ConfirmDialog";

function abrir(props: Partial<Parameters<typeof ConfirmDialog>[0]> = {}) {
  const onConfirm = vi.fn();
  const onClose = vi.fn();
  const utils = render(
    <ConfirmDialog open title="Rechazar la solicitud" confirmLabel="Sí, rechazar" onConfirm={onConfirm} onClose={onClose} {...props}>
      Texto de ayuda
    </ConfirmDialog>,
  );
  return { onConfirm, onClose, ...utils };
}

describe("ConfirmDialog", () => {
  it("es un diálogo con su título y su texto", () => {
    abrir();
    expect(screen.getByRole("dialog", { name: "Rechazar la solicitud" })).toHaveTextContent("Texto de ayuda");
  });

  it("confirmar avisa sin comentario", () => {
    const { onConfirm } = abrir();
    fireEvent.click(screen.getByRole("button", { name: "Sí, rechazar" }));
    expect(onConfirm).toHaveBeenCalledWith("");
  });

  it("el campo de comentario tiene su etiqueta y se manda sin espacios sobrantes", () => {
    const { onConfirm } = abrir({ comentario: "Comentario (opcional)" });
    fireEvent.change(screen.getByRole("textbox", { name: "Comentario (opcional)" }), { target: { value: "  todavía no  " } });
    fireEvent.click(screen.getByRole("button", { name: "Sí, rechazar" }));
    expect(onConfirm).toHaveBeenCalledWith("todavía no");
  });

  it("si el comentario es obligatorio no confirma vacío y explica por qué", () => {
    const { onConfirm } = abrir({ comentario: "Motivo", comentarioRequerido: true });
    fireEvent.click(screen.getByRole("button", { name: "Sí, rechazar" }));
    expect(onConfirm).not.toHaveBeenCalled();
    const campo = screen.getByRole("textbox", { name: /Motivo/ });
    expect(campo).toHaveAttribute("aria-invalid", "true");
    expect(campo).toHaveAccessibleDescription("Escribe por qué se debe eliminar.");
  });

  it("Cancelar cierra", () => {
    const { onClose } = abrir();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("al volver a abrirse después de confirmar, el comentario está vacío", () => {
    const onConfirm = vi.fn();
    const props = { title: "Rechazar", confirmLabel: "Sí", comentario: "Comentario", onConfirm, onClose: () => {}, children: "x" };
    const { rerender } = render(<ConfirmDialog open {...props} />);
    fireEvent.change(screen.getByRole("textbox", { name: "Comentario" }), { target: { value: "algo" } });
    fireEvent.click(screen.getByRole("button", { name: "Sí" }));
    rerender(<ConfirmDialog open={false} {...props} />);
    rerender(<ConfirmDialog open {...props} />);
    expect(screen.getByRole("textbox", { name: "Comentario" })).toHaveValue("");
  });

  it("mientras carga no deja confirmar ni cancelar", () => {
    abrir({ loading: true });
    expect(screen.getByRole("button", { name: "Un momento…" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeDisabled();
  });
});
