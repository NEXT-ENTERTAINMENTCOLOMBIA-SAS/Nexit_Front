/**
 * El botón del correo de invitación vuelve a Nexit con la sesión en el fragmento de la URL
 * (`/#access_token=…&type=invite`). El cliente de `@supabase/ssr` trabaja siempre en modo PKCE y rechaza ese
 * formato ("Not a valid PKCE flow url"): quien abría su invitación veía el login, sin sesión ni explicación
 * (2026-12-22). Por eso el enlace se lee acá, antes de crear el cliente (ver supabase-client.ts).
 *
 * Solo se acepta el tipo "invite": los demás correos de Nexit usan un código, no un enlace.
 */
export type EnlaceInvitacion = { tipo: "sesion"; accessToken: string; refreshToken: string } | { tipo: "vencido" };

export function leerEnlaceInvitacion(hash: string): EnlaceInvitacion | null {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  if (params.get("error_code") === "otp_expired") return { tipo: "vencido" };
  const accessToken = params.get("access_token");
  const refreshToken = params.get("refresh_token");
  if (params.get("type") !== "invite" || !accessToken || !refreshToken) return null;
  return { tipo: "sesion", accessToken, refreshToken };
}

/** Lee el enlace y lo borra de la barra de direcciones: la sesión no debe quedar en el historial. */
export function tomarEnlaceInvitacion(): EnlaceInvitacion | null {
  if (typeof window === "undefined" || !window.location.hash) return null;
  const enlace = leerEnlaceInvitacion(window.location.hash);
  if (enlace) window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
  return enlace;
}
