// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { leerEnlaceInvitacion, tomarEnlaceInvitacion } from "./enlace-invitacion";

describe("enlace del correo de invitación", () => {
  afterEach(() => window.history.replaceState(null, "", "/"));

  it("toma la sesión de una invitación", () => {
    expect(leerEnlaceInvitacion("#access_token=a.b.c&expires_in=3600&refresh_token=r1&token_type=bearer&type=invite")).toEqual({
      tipo: "sesion", accessToken: "a.b.c", refreshToken: "r1",
    });
  });

  it("reconoce el enlace vencido o ya usado", () => {
    expect(leerEnlaceInvitacion("#error=access_denied&error_code=otp_expired&error_description=x")).toEqual({ tipo: "vencido" });
  });

  it("ignora sesiones que no vienen de una invitación y otros fragmentos", () => {
    expect(leerEnlaceInvitacion("#access_token=a&refresh_token=r&type=recovery")).toBeNull();
    expect(leerEnlaceInvitacion("#access_token=a&type=invite")).toBeNull();
    expect(leerEnlaceInvitacion("#seccion")).toBeNull();
  });

  it("borra la sesión de la barra de direcciones", () => {
    window.history.replaceState(null, "", "/login?x=1#access_token=a&refresh_token=r&type=invite");
    expect(tomarEnlaceInvitacion()?.tipo).toBe("sesion");
    expect(window.location.hash).toBe("");
    expect(window.location.search).toBe("?x=1");
  });
});
