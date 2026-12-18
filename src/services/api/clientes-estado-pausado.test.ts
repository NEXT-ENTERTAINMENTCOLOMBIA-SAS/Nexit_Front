import { beforeEach, describe, expect, it, vi } from "vitest";

const get = vi.fn();
const put = vi.fn();
vi.mock("@/lib/api-client", () => ({ apiClient: { get, put } }));
const { clientesApi } = await import("./clientes-service");

describe("clientesApi -- transición del estado Inactivo a Pausado", () => {
  beforeEach(() => vi.clearAllMocks());

  it("lee igual el back anterior (Inactivo) y el nuevo (Pausado)", async () => {
    get.mockResolvedValue([{ id: "1", estado: "Pausado" }, { id: "2", estado: "Inactivo" }, { id: "3", estado: "Activo" }]);
    expect((await clientesApi.list()).map((c) => c.estado)).toEqual(["Inactivo", "Inactivo", "Activo"]);
  });

  it("al guardar, la respuesta del back nuevo también se normaliza", async () => {
    put.mockResolvedValue({ id: "1", estado: "Pausado" });
    expect((await clientesApi.update("1", { estado: "Inactivo" } as never)).estado).toBe("Inactivo");
  });
});
