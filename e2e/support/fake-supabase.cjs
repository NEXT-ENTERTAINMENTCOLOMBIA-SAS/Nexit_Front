// Supabase Auth falso para las pruebas de extremo a extremo (solo localhost, nunca en producción).
// Responde lo mínimo que usan @supabase/ssr y supabase-js: login con contraseña, código de un solo uso,
// refrescar y validar la sesión. La API del backend se simula aparte, dentro de cada prueba
// (e2e/support/fake-api.ts). Contraseña de las cuentas: Qa-Clave-2026!  Código: 123456
const http = require("http");
const crypto = require("crypto");

const SECRET = "solo-pruebas-e2e-0123456789abcdef0123456789abcdef";
const ISS = "http://localhost:54321/auth/v1";
const USERS = {
  super_admin: ["11111111-1111-1111-1111-111111111111", "qa.super@agencianextmkt.com"],
  admin: ["22222222-2222-2222-2222-222222222222", "qa.admin@agencianextmkt.com"],
  manager: ["33333333-3333-3333-3333-333333333333", "qa.manager@agencianextmkt.com"],
  miembro: ["44444444-4444-4444-4444-444444444444", "qa.miembro@agencianextmkt.com"],
  inactivo: ["55555555-5555-5555-5555-555555555555", "qa.inactivo@agencianextmkt.com"],
  nuevo: ["66666666-6666-6666-6666-666666666666", "qa.nuevo@agencianextmkt.com"],
};
const ROL_TOKEN = { super_admin: "super_admin", admin: "admin", manager: "manager", miembro: "miembro", inactivo: "miembro", nuevo: "miembro" };

const CON_CONTRASENA_INICIAL = ["super_admin", "admin", "manager", "miembro", "inactivo"];
const conContrasena = new Set(CON_CONTRASENA_INICIAL);
const b64u = (b) => Buffer.from(b).toString("base64url");
function firmar(payload) {
  const h = b64u(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const p = b64u(JSON.stringify(payload));
  const s = crypto.createHmac("sha256", SECRET).update(`${h}.${p}`).digest("base64url");
  return `${h}.${p}.${s}`;
}
function usuario(clave) {
  const [id, email] = USERS[clave];
  return {
    id, email, aud: "authenticated", role: "authenticated",
    app_metadata: { provider: "email" }, user_metadata: { password_set: conContrasena.has(clave) },
    created_at: "2026-12-01T00:00:00Z", email_confirmed_at: "2026-12-01T00:00:00Z",
  };
}
function sesion(clave) {
  const [id, email] = USERS[clave];
  const iat = Math.floor(Date.now() / 1000);
  const exp = iat + 8 * 3600;
  const access_token = firmar({ sub: id, email, aud: "authenticated", iss: ISS, iat, exp, role: "authenticated", user_role: ROL_TOKEN[clave] });
  return { access_token, token_type: "bearer", expires_in: exp - iat, expires_at: exp, refresh_token: `qa-${clave}`, user: usuario(clave) };
}
function claveDesdeToken(auth) {
  try {
    const sub = JSON.parse(Buffer.from((auth || "").replace(/^Bearer /, "").split(".")[1], "base64url")).sub;
    return Object.keys(USERS).find((k) => USERS[k][0] === sub);
  } catch { return undefined; }
}

http.createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", req.headers.origin || "*");
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Headers", "authorization, apikey, x-client-info, content-type, x-supabase-api-version");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
  const url = new URL(req.url, "http://localhost");
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const json = (code, obj) => { res.writeHead(code, { "Content-Type": "application/json" }); res.end(JSON.stringify(obj)); };
    if (url.pathname === "/health") return json(200, { ok: true });
    // Deja las cuentas como al arrancar (la prueba del invitado le crea contraseña a "nuevo").
    if (url.pathname === "/qa/reset") {
      conContrasena.clear();
      CON_CONTRASENA_INICIAL.forEach((c) => conContrasena.add(c));
      return json(200, { ok: true });
    }
    // Atajo para que cada prueba entre ya con sesión sin pasar por el login.
    if (url.pathname === "/qa/session") {
      const clave = url.searchParams.get("rol");
      return USERS[clave] ? json(200, sesion(clave)) : json(400, { error: "rol desconocido" });
    }
    if (url.pathname === "/auth/v1/.well-known/jwks.json") return json(200, { keys: [] });
    if (url.pathname === "/auth/v1/user") {
      const clave = claveDesdeToken(req.headers.authorization);
      if (req.method === "PUT" && clave) { try { if (JSON.parse(body).password) conContrasena.add(clave); } catch {} return json(200, usuario(clave)); }
      return clave ? json(200, usuario(clave)) : json(401, { code: "bad_jwt", message: "invalid JWT" });
    }
    const claveDeCorreo = (correo) => Object.keys(USERS).find((k) => USERS[k][1] === String(correo || "").toLowerCase());
    if (url.pathname === "/auth/v1/otp" || url.pathname === "/auth/v1/recover") return json(200, {});
    if (url.pathname === "/auth/v1/verify") {
      let b = {}; try { b = JSON.parse(body); } catch {}
      const clave = claveDeCorreo(b.email);
      if (b.token !== "123456" || !clave) return json(403, { code: "otp_expired", error_code: "otp_expired", msg: "Token has expired or is invalid" });
      return json(200, sesion(clave));
    }
    if (url.pathname === "/auth/v1/token" && url.searchParams.get("grant_type") === "password") {
      let b = {}; try { b = JSON.parse(body); } catch {}
      const clave = claveDeCorreo(b.email);
      if (!clave || b.password !== "Qa-Clave-2026!") return json(400, { code: "invalid_credentials", error_code: "invalid_credentials", msg: "Invalid login credentials" });
      return json(200, sesion(clave));
    }
    if (url.pathname === "/auth/v1/token") {
      let rt; try { rt = JSON.parse(body).refresh_token; } catch {}
      const clave = rt && rt.replace(/^qa-/, "");
      return USERS[clave] ? json(200, sesion(clave)) : json(400, { code: "refresh_token_not_found", message: "Invalid Refresh Token" });
    }
    if (url.pathname === "/auth/v1/logout") { res.writeHead(204); return res.end(); }
    json(404, { message: "no implementado en el mock de QA" });
  });
}).listen(Number(process.env.FAKE_SUPABASE_PORT || 54321), () => console.log("Supabase falso de pruebas listo"));
