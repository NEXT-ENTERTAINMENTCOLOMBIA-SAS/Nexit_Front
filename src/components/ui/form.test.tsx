// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Field, Input, PasswordInput } from "./form";
import { StarRatingInput } from "./StarRating";

describe("Field", () => {
  it("une la etiqueta con su casilla", () => {
    render(<Field label="Nombre" required><Input defaultValue="" /></Field>);
    expect(screen.getByRole("textbox", { name: "Nombre" })).toHaveAttribute("aria-required", "true");
  });
  it("con error marca la casilla y la describe con el mensaje", () => {
    render(<Field label="Correo" error="Escribe un correo válido"><Input defaultValue="x" /></Field>);
    const campo = screen.getByRole("textbox", { name: "Correo" });
    expect(campo).toHaveAttribute("aria-invalid", "true");
    expect(campo).toHaveAccessibleDescription("Escribe un correo válido");
  });
});

describe("PasswordInput", () => {
  it("deja ver y ocultar la contraseña", () => {
    const { container } = render(<PasswordInput defaultValue="Secreta-1" />);
    const campo = container.querySelector("input")!;
    expect(campo).toHaveAttribute("type", "password");
    fireEvent.click(screen.getByRole("button"));
    expect(campo).toHaveAttribute("type", "text");
  });
});

describe("StarRatingInput", () => {
  it("elige una valoración y la marca para lectores de pantalla", () => {
    const onChange = vi.fn();
    render(<StarRatingInput value={3} onChange={onChange} />);
    expect(screen.getByRole("button", { name: "3 de 5" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "4 de 5" })).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(screen.getByRole("button", { name: "5 de 5" }));
    expect(onChange).toHaveBeenCalledWith(5);
  });
  it("tocar la estrella ya elegida la quita", () => {
    const onChange = vi.fn();
    render(<StarRatingInput value={3} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "3 de 5" }));
    expect(onChange).toHaveBeenCalledWith(null); // el back rechaza un 0
  });
});
