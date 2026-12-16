// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Pagination, paginaNumeros } from "./Pagination";

describe("paginaNumeros", () => {
  it("con pocas páginas las muestra todas", () => {
    expect(paginaNumeros(1, 1)).toEqual([1]);
    expect(paginaNumeros(2, 3)).toEqual([1, 2, 3]);
  });
  it("con muchas páginas resume con puntos suspensivos y nunca pasa de 7 casillas", () => {
    expect(paginaNumeros(1, 10)).toEqual([1, 2, "…", 10]);
    expect(paginaNumeros(5, 10)).toEqual([1, "…", 4, 5, 6, "…", 10]);
    expect(paginaNumeros(10, 10)).toEqual([1, "…", 9, 10]);
    for (let p = 1; p <= 50; p++) expect(paginaNumeros(p, 50).length).toBeLessThanOrEqual(7);
  });
});

describe("Pagination", () => {
  const base = { total: 45, page: 2, perPage: 10, onPageChange: () => {}, onPerPageChange: () => {} };

  it("muestra el rango visible", () => {
    render(<Pagination {...base} />);
    expect(screen.getByText("11–20 de 45")).toBeInTheDocument();
  });

  it("sin registros dice 0 de 0 y no muestra flechas", () => {
    render(<Pagination {...base} total={0} page={1} />);
    expect(screen.getByText("0 de 0")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Página anterior" })).toBeNull();
  });

  it("marca la página actual para lectores de pantalla", () => {
    render(<Pagination {...base} />);
    expect(screen.getByRole("button", { name: "2" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "3" })).not.toHaveAttribute("aria-current");
  });

  it("marca cuántas filas por página están elegidas", () => {
    render(<Pagination {...base} />);
    expect(screen.getByRole("button", { name: "10" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Todas" })).toHaveAttribute("aria-pressed", "false");
  });

  it("las flechas cambian de página y se desactivan en los extremos", () => {
    const onPageChange = vi.fn();
    const { rerender } = render(<Pagination {...base} page={1} onPageChange={onPageChange} />);
    expect(screen.getByRole("button", { name: "Página anterior" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Página siguiente" }));
    expect(onPageChange).toHaveBeenLastCalledWith(2);
    rerender(<Pagination {...base} page={5} onPageChange={onPageChange} />);
    expect(screen.getByRole("button", { name: "Página siguiente" })).toBeDisabled();
  });

  it("una página fuera de rango se trata como la última", () => {
    render(<Pagination {...base} page={99} />);
    expect(screen.getByText("41–45 de 45")).toBeInTheDocument();
  });

  it("'Todas' pide 0 filas por página y muestra todo en una sola página", () => {
    const onPerPageChange = vi.fn();
    const { rerender } = render(<Pagination {...base} onPerPageChange={onPerPageChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Todas" }));
    expect(onPerPageChange).toHaveBeenCalledWith(0);
    rerender(<Pagination {...base} perPage={0} page={1} />);
    expect(screen.getByText("1–45 de 45")).toBeInTheDocument();
  });
});
