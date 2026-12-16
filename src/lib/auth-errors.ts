/**
 * Supabase Auth responde sus errores en inglés ("Invalid login credentials", "Token has expired
 * or is invalid", ...). Antes /login y /registro los mostraban tal cual, en medio de una interfaz
 * en español. Esto los traduce: primero por el `code` estable que manda Supabase, y si no viene,
 * por el texto. Lo que no se reconoce cae en un mensaje genérico en español (nunca en inglés).
 */

interface AuthErrorLike {
  message?: string;
  code?: string;
  status?: number;
}

const POR_CODIGO: Record<string, string> = {
  invalid_credentials: "Correo o contraseña incorrectos.",
  otp_expired: "El código venció o no es válido. Pide uno nuevo.",
  over_email_send_rate_limit: "Ya te enviamos un código hace poco. Espera un minuto antes de pedir otro.",
  over_request_rate_limit: "Demasiados intentos seguidos. Espera un momento y vuelve a intentar.",
  same_password: "La nueva contraseña debe ser distinta de la anterior.",
  weak_password: "La contraseña no cumple los requisitos de seguridad.",
  email_not_confirmed: "Tu correo todavía no está confirmado. Inicia con código.",
  user_not_found: "No encontramos una cuenta con ese correo.",
  user_banned: "Esta cuenta está bloqueada. Habla con un administrador.",
  signup_disabled: "Ese correo no tiene una cuenta en Nexit. Pide a un administrador que te invite.",
  otp_disabled: "Ese correo no tiene una cuenta en Nexit. Pide a un administrador que te invite.",
  session_not_found: "Tu sesión venció. Vuelve a iniciar sesión.",
  reauthentication_needed: "Por seguridad, vuelve a iniciar sesión para cambiar tu contraseña.",
};

const POR_TEXTO: Array<[RegExp, string]> = [
  [/invalid login credentials/i, POR_CODIGO.invalid_credentials],
  [/token has expired|otp.*(expired|invalid)|invalid.*otp/i, POR_CODIGO.otp_expired],
  [/for security purposes, you can only request this after (\d+) seconds?/i, "Por seguridad, espera $1 segundos antes de pedir otro código."],
  [/rate limit/i, POR_CODIGO.over_request_rate_limit],
  [/should be different from the old password/i, POR_CODIGO.same_password],
  [/password should|weak password/i, POR_CODIGO.weak_password],
  [/email not confirmed/i, POR_CODIGO.email_not_confirmed],
  [/signups not allowed/i, POR_CODIGO.signup_disabled],
  [/failed to fetch|network/i, "No se pudo conectar. Revisa tu conexión a internet."],
];

export function traducirErrorAuth(error: AuthErrorLike | null | undefined): string {
  if (!error) return "Ocurrió un error inesperado. Intenta de nuevo.";
  if (error.code && POR_CODIGO[error.code]) return POR_CODIGO[error.code];
  const texto = error.message ?? "";
  for (const [patron, traduccion] of POR_TEXTO) {
    const match = patron.exec(texto);
    if (match) return traduccion.replace("$1", match[1] ?? "");
  }
  return "No se pudo completar la acción. Intenta de nuevo en un momento.";
}

/** Los correos con el código a veces se copian con espacios ("123 456"): se dejan solo los dígitos. */
export function normalizarCodigo(valor: string): string {
  return valor.replace(/\s+/g, "");
}
