// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { act, render, screen, fireEvent } from "@testing-library/react";
import { Dropdown, normalizarBusqueda } from "./Dropdown";

const opciones = ["Bogotá", "Medellín", "Cali", "Barranquilla", "Cartagena", "Cúcuta", "Pereira"].map((c, i) => ({ value: `c${i}`, label: c }));

describe("normalizarBusqueda", () => {
  it("quita tildes y pasa a minúsculas", () => {
    expect(normalizarBusqueda("Bogotá CÚCUTA Ñandú")).toBe("bogota cucuta nandu");
  });
});

describe("Dropdown", () => {
  it("muestra el texto de ayuda sin valor y la opción elegida con valor", () => {
    const { rerender } = render(<Dropdown value="" onChange={() => {}} placeholder="Elige ciudad" options={opciones} />);
    expect(screen.getByRole("button", { name: "Elige ciudad" })).toHaveAttribute("aria-expanded", "false");
    rerender(<Dropdown value="c1" onChange={() => {}} placeholder="Elige ciudad" options={opciones} />);
    expect(screen.getByRole("button", { name: "Medellín" })).toBeInTheDocument();
  });

  it("abre una lista de opciones accesible y marca la elegida", () => {
    render(<Dropdown value="c1" onChange={() => {}} placeholder="Elige ciudad" options={opciones} />);
    fireEvent.click(screen.getByRole("button", { name: "Medellín" }));
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Medellín" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("option", { name: "Cali" })).toHaveAttribute("aria-selected", "false");
  });

  it("elegir una opción avisa el valor y cierra", () => {
    const onChange = vi.fn();
    render(<Dropdown value="" onChange={onChange} placeholder="Elige ciudad" options={opciones} />);
    fireEvent.click(screen.getByRole("button", { name: "Elige ciudad" }));
    fireEvent.click(screen.getByRole("option", { name: "Cali" }));
    expect(onChange).toHaveBeenCalledWith("c2");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("con muchas opciones busca sin importar tildes y Enter elige la primera", () => {
    const onChange = vi.fn();
    render(<Dropdown value="" onChange={onChange} placeholder="Elige ciudad" options={opciones} />);
    fireEvent.click(screen.getByRole("button", { name: "Elige ciudad" }));
    const buscador = screen.getByPlaceholderText("Escribe para buscar…");
    fireEvent.change(buscador, { target: { value: "cucu" } });
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["Cúcuta"]);
    fireEvent.keyDown(buscador, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith("c5");
  });

  it("sin coincidencias lo dice", () => {
    render(<Dropdown value="" onChange={() => {}} placeholder="Elige ciudad" options={opciones} />);
    fireEvent.click(screen.getByRole("button", { name: "Elige ciudad" }));
    fireEvent.change(screen.getByPlaceholderText("Escribe para buscar…"), { target: { value: "zzz" } });
    expect(screen.getByText("Sin resultados para “zzz”")).toBeInTheDocument();
  });

  it("con pocas opciones no muestra buscador", () => {
    render(<Dropdown value="" onChange={() => {}} placeholder="Sí o no" options={[{ value: "s", label: "Sí" }, { value: "n", label: "No" }]} />);
    fireEvent.click(screen.getByRole("button", { name: "Sí o no" }));
    expect(screen.queryByPlaceholderText("Escribe para buscar…")).toBeNull();
  });

  it("Escape cierra la lista y marca la tecla como usada", () => {
    render(<Dropdown value="" onChange={() => {}} placeholder="Elige ciudad" options={opciones} />);
    fireEvent.click(screen.getByRole("button", { name: "Elige ciudad" }));
    const evento = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => { document.dispatchEvent(evento); });
    expect(evento.defaultPrevented).toBe(true);
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("deshabilitado muestra su pista y no abre", () => {
    render(<Dropdown value="" onChange={() => {}} placeholder="Ciudad" options={opciones} disabled disabledHint="Elige país primero" />);
    const boton = screen.getByRole("button", { name: "Elige país primero" });
    expect(boton).toBeDisabled();
    fireEvent.click(boton);
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("los grupos muestran su título y filtran por dentro", () => {
    render(
      <Dropdown
        value=""
        onChange={() => {}}
        placeholder="Estado"
        groups={[
          { label: "Preventa", options: [{ value: "a", label: "Propuesta" }] },
          { label: "Ejecución", options: [{ value: "b", label: "En curso" }] },
        ]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Estado" }));
    expect(screen.getByText("Preventa")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "En curso" })).toBeInTheDocument();
  });
});
