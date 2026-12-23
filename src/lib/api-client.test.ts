import { describe, it, expect, vi, afterEach } from "vitest";

/**
 * api-client.ts es el único punto por el que el frontend habla con
 * Nexit_Back -- estas pruebas cubren que traduce bien los dos formatos de
 * error reales del backend (GlobalExceptionHandlerMiddleware.cs y los 400 de
 * validación automáticos de ASP.NET Core) y que una falla de red no revienta
 * la app sino que se convierte en un ApiError legible.
 */
vi.mock("./supabase-client", () => ({
  supabase: { auth: { getSession: vi.fn().mockResolvedValue({ data: { session: null } }) } },
}));

const { apiClient, ApiError } = await import("./api-client");

const originalFetch = global.fetch;
afterEach(() => {
  global.fetch = originalFetch;
  vi.unstubAllEnvs();
});

function mockFetchOnce(status: number, body: unknown) {
  global.fetch = vi.fn().mockResolvedValue({
    status,
    ok: status >= 200 && status < 300,
    json: async () => body,
  }) as unknown as typeof fetch;
}

describe("apiClient -- casos felices", () => {
  it("GET devuelve el body parseado", async () => {
    mockFetchOnce(200, { hola: "mundo" });
    await expect(apiClient.get("/api/algo")).resolves.toEqual({ hola: "mundo" });
  });

  it("204 No Content devuelve undefined en vez de intentar parsear JSON vacío", async () => {
    global.fetch = vi.fn().mockResolvedValue({ status: 204, ok: true, json: async () => null }) as unknown as typeof fetch;
    await expect(apiClient.delete("/api/algo/1")).resolves.toBeUndefined();
  });
});

describe("apiClient -- error de negocio (GlobalExceptionHandlerMiddleware)", () => {
  it("usa el message y el traceId del body, no un genérico", async () => {
    mockFetchOnce(409, {
      statusCode: 409,
      message: "Ya existe un proveedor con ese correo.",
      traceId: "trace-abc-123",
      timestamp: "2026-09-01T00:00:00Z",
    });
    await expect(apiClient.get("/api/proveedores")).rejects.toMatchObject({
      statusCode: 409,
      message: "Ya existe un proveedor con ese correo.",
      traceId: "trace-abc-123",
    });
  });

  it("el estado de cliente «Inactivo» del back se nombra «Pausado», como en pantalla", async () => {
    mockFetchOnce(409, { statusCode: 409, message: "Este cliente tiene 1 proyecto, así que no se puede eliminar. Márcalo como Inactivo, o asígnale otro cliente.", traceId: "t" });
    await expect(apiClient.delete("/api/clientes/1")).rejects.toMatchObject({
      message: "Este cliente tiene 1 proyecto, así que no se puede eliminar. Márcalo como Pausado, o asígnale otro cliente.",
    });
  });

  it("el error resultante es una instancia real de ApiError", async () => {
    mockFetchOnce(500, { statusCode: 500, message: "Error interno", traceId: "t1" });
    try {
      await apiClient.get("/api/x");
      expect.unreachable("debía lanzar");
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
    }
  });
});

describe("apiClient -- error de validación (400 automático de ASP.NET Core)", () => {
  it("usa el primer mensaje de campo y expone fieldErrors completo", async () => {
    mockFetchOnce(400, {
      title: "One or more validation errors occurred.",
      status: 400,
      errors: {
        Email: ["El correo no es válido."],
        Nombre: ["El nombre es requerido."],
      },
      traceId: "trace-val-1",
    });
    await expect(apiClient.post("/api/clientes", {})).rejects.toMatchObject({
      statusCode: 400,
      message: "El correo no es válido.",
      fieldErrors: { Email: ["El correo no es válido."], Nombre: ["El nombre es requerido."] },
    });
  });

  it("si no hay mensaje de campo, cae al title", async () => {
    mockFetchOnce(400, { title: "Solicitud inválida.", status: 400, errors: {} });
    await expect(apiClient.post("/api/clientes", {})).rejects.toMatchObject({
      message: "Solicitud inválida.",
    });
  });
});

describe("apiClient -- backend inalcanzable", () => {
  it("una excepción de fetch (red caída, backend apagado, CORS) se convierte en ApiError con statusCode 0", async () => {
    global.fetch = vi.fn().mockRejectedValue(new TypeError("Failed to fetch")) as unknown as typeof fetch;
    await expect(apiClient.get("/api/proveedores")).rejects.toMatchObject({
      statusCode: 0,
      message: expect.stringContaining("No se pudo conectar"),
    });
  });
});

describe("apiClient -- adjunta el token de sesión cuando existe", () => {
  it("incluye Authorization: Bearer <token> si hay sesión", async () => {
    vi.resetModules();
    vi.doMock("./supabase-client", () => ({
      supabase: {
        auth: {
          getSession: vi.fn().mockResolvedValue({ data: { session: { access_token: "token-de-prueba" } } }),
        },
      },
    }));
    const { apiClient: apiClientConSesion } = await import("./api-client");

    let capturedHeaders: Headers | undefined;
    global.fetch = vi.fn().mockImplementation((_url: string, init: RequestInit) => {
      capturedHeaders = init.headers as Headers;
      return Promise.resolve({ status: 200, ok: true, json: async () => ({}) });
    }) as unknown as typeof fetch;

    await apiClientConSesion.get("/api/x");
    expect(capturedHeaders?.get("Authorization")).toBe("Bearer token-de-prueba");
  });
});

describe("apiClient -- respuestas sin mensaje (por ejemplo el 403 vacío de las políticas de ASP.NET)", () => {
  function mockFetchSinCuerpo(status: number) {
    global.fetch = vi.fn().mockResolvedValue({
      status,
      ok: false,
      json: async () => {
        throw new SyntaxError("Unexpected end of JSON input");
      },
    }) as unknown as typeof fetch;
  }

  it.each([
    [401, "Tu sesión venció"],
    [403, "No tienes permiso"],
    [404, "No se encontró"],
    [429, "Demasiadas solicitudes"],
  ])("%i explica qué pasó en vez del mensaje genérico", async (status, texto) => {
    mockFetchSinCuerpo(status);
    await expect(apiClient.delete("/api/adjuntos/1")).rejects.toMatchObject({
      statusCode: status,
      message: expect.stringContaining(texto),
    });
  });

  it("una lectura frenada (429) se repite sola; lo que guarda no", async () => {
    vi.useFakeTimers();
    try {
      const responder = vi
        .fn()
        .mockResolvedValueOnce(new Response(null, { status: 429 }))
        .mockResolvedValue(new Response(JSON.stringify([1]), { status: 200 }));
      vi.stubGlobal("fetch", responder);
      const lectura = apiClient.get("/api/clientes");
      await vi.advanceTimersByTimeAsync(2_000);
      await expect(lectura).resolves.toEqual([1]);
      expect(responder).toHaveBeenCalledTimes(2);

      const guardar = vi.fn().mockResolvedValue(new Response(null, { status: 429 }));
      vi.stubGlobal("fetch", guardar);
      await expect(apiClient.post("/api/clientes", {})).rejects.toMatchObject({ statusCode: 429 });
      expect(guardar).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
