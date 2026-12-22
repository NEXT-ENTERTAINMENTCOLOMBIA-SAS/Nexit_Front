"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type InputHTMLAttributes } from "react";
import { ArrowRight, Mail } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { AuthShell } from "@/components/ui/AuthShell";
import { Field, Input, PasswordInput } from "@/components/ui/form";
import { Spinner } from "@/components/ui/Spinner";
import { Intro } from "@/components/ui/Intro";
import { useUiStore } from "@/store/ui-store";
import { authApi } from "@/services/api";
import { ApiError } from "@/lib/api-client";
import { enlaceInvitacion, entradaPorInvitacion, supabase } from "@/lib/supabase-client";
import { validatePassword } from "@/lib/password-policy";
import { PASSWORD_SET_METADATA, confirmarContrasenaEnBackend, tieneContrasenaMarcada, guardarContrasena } from "@/lib/password-status";
import { esDominioPermitido, mensajeDominioNoPermitido } from "@/lib/dominios-correo";
import { destinoAlEntrar } from "@/lib/last-section";
import { normalizarCodigo, traducirErrorAuth } from "@/lib/auth-errors";
import styles from "@/styles/login.module.css";

/** Recuerda el último correo usado para iniciar sesión, en este navegador
 * -- ported 2026-09-01, según Nexit_Back/docs/10 §2.2: "el correo puede
 * quedar recordado del ingreso anterior para prellenar el campo" (la
 * pantalla no decide "primera vez o no" por adelantado -- eso es a
 * propósito, ver docs/10 -- pero sí puede ahorrarle escribirlo de nuevo). */
const LAST_EMAIL_KEY = "nexit_last_email";

function rememberEmail(value: string) {
  try {
    localStorage.setItem(LAST_EMAIL_KEY, value);
  } catch {
    // localStorage no disponible -- no es crítico, solo se pierde el prellenado.
  }
}

/**
 * Login real contra Supabase Auth (Nexit_Back/docs/10, sección 2.2 y 2.3 -- ver
 * también HU-01/HU-02/HU-04 en docs/12). Nunca habla con Nexit_Back: el
 * intercambio de credenciales es 100% frontend <-> Supabase.
 *
 *  - "Iniciar con código": para quien todavía no tiene contraseña (primera vez) --
 *    signInWithOtp -> verifyOtp(type: "email") -> crea su contraseña con updateUser.
 *  - "Iniciar con contraseña": para quien ya la tiene -- signInWithPassword.
 *  - "¿Olvidaste tu contraseña?": resetPasswordForEmail -> verifyOtp(type: "recovery")
 *    -> updateUser con la nueva contraseña (HU-04).
 *
 * Layout de dos paneles ported 2026-08-28 del mockup aprobado (Claude Diseño) --
 * el panel oscuro de la izquierda es solo presentación; toda la lógica de
 * arriba vive intacta en el panel derecho, paso a paso como antes.
 */

type Step =
  | "email"
  | "otp"
  | "create-password"
  | "password"
  | "recover-request"
  | "recover-code"
  | "recover-password";

/** Input de correo con ícono -- usado en los 3 pasos que piden el correo. */
function EmailInput({
  style,
  invalid,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return (
    <div className="relative">
      <Mail
        size={17}
        strokeWidth={1.7}
        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-3"
      />
      <Input
        type="email"
        autoComplete="email"
        invalid={invalid}
        style={{ height: 48, padding: "0 14px 0 40px", fontSize: 16, ...style }}
        {...props}
      />
    </div>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const pushToast = useUiStore((s) => s.pushToast);

  const [step, setStep] = useState<Step>("email");
  // Arranca vacío tanto en el servidor como en el primer render del cliente
  // -- a propósito. Antes se leía localStorage en el inicializador de
  // useState, pero ese inicializador también corre durante el renderizado
  // en el servidor (Next.js SSR), donde localStorage no existe: el
  // servidor siempre renderizaba el campo vacío y, si el navegador SÍ tenía
  // un correo recordado, el cliente lo mostraba apenas hidrataba -- server
  // y cliente no coincidían y React tiraba "Hydration failed" (mismo
  // problema que tenía Intro.tsx). El correo recordado se carga abajo, en
  // el efecto que ya existía para la autodetección "recurrente" (docs/30) --
  // así no hay dos lugares leyendo la misma llave de localStorage.
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // true cuando la persona llegó al paso de contraseña por el enlace manual "¿Ya tienes contraseña?"
  // (es decir, el backend NO la tenía marcada como recurrente): si inicia sesión bien, es prueba de
  // que sí tiene contraseña, así que se corrige la marca para que el próximo ingreso no vuelva a
  // pedirle crearla.
  const [marcaPorVerificar, setMarcaPorVerificar] = useState(false);
  // Aviso cuando el dashboard cerró la sesión porque la cuenta está desactivada (?motivo=cuenta-inactiva).
  const [avisoCuentaInactiva, setAvisoCuentaInactiva] = useState(false);
  const [invitacionEnlace, setInvitacionEnlace] = useState<"abriendo" | "vencido" | null>(null);
  // Quien ya tiene contraseña y elige "¿Prefieres iniciar con código?": sin esto, "Enviar código"
  // volvía a consultar la cuenta y lo regresaba al paso de contraseña, sin forma de usar el código.
  const [prefiereCodigo, setPrefiereCodigo] = useState(false);

  // Autodetección "recurrente" al cargar la pantalla (docs/30): si el correo
  // recordado ya tiene contraseña configurada, salta directo al paso de
  // contraseña sin que la persona tenga que escribir nada. Si falla (backend
  // caído, cuenta sin marca aún, etc.) o dice que no tiene, se queda en el
  // paso de correo como siempre -- por eso el catch no hace nada: se degrada
  // con gracia al comportamiento manual que ya existía (docs/10 §2.2).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("motivo") !== "cuenta-inactiva") return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- el motivo solo se puede leer ya montado (igual que el correo recordado)
    setAvisoCuentaInactiva(true);
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  // Quien llega desde el correo de invitación (ver enlace-invitacion.ts): entra directo a completar su
  // registro; si el enlace venció o ya se usó, se le dice cómo entrar igual, con un código.
  useEffect(() => {
    if (!enlaceInvitacion) return;
    // Next vuelve a poner la dirección con la que arrancó, así que se limpia también acá.
    window.history.replaceState(null, "", window.location.pathname);
    let vigente = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- el enlace solo existe en el navegador
    if (enlaceInvitacion.tipo === "sesion") setInvitacionEnlace("abriendo");
    void entradaPorInvitacion.then((adentro) => {
      if (!vigente) return;
      if (adentro) router.replace("/registro");
      else setInvitacionEnlace("vencido");
    });
    return () => {
      vigente = false;
    };
  }, [router]);

  useEffect(() => {
    let correoRecordado = "";
    try {
      correoRecordado = localStorage.getItem(LAST_EMAIL_KEY)?.trim() ?? "";
    } catch {
      // localStorage no disponible -- no es crítico, solo se pierde el prellenado.
    }
    if (!correoRecordado) return;
    // Deliberado: mismo motivo que en Intro.tsx -- el correo recordado solo
    // se puede leer después de montar (ver comentario junto a useState de
    // arriba), así que llenarlo implica un setState acá.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEmail(correoRecordado);
    authApi
      .estadoCuenta(correoRecordado)
      .then((estado) => {
        // Solo si sigue en el paso de correo: si ya pidió código o escribió otra cosa mientras
        // llegaba la respuesta, no se la arrebata.
        if (estado.tieneContrasena) setStep((actual) => (actual === "email" ? "password" : actual));
      })
      .catch(() => {
        // Silencioso a propósito -- ver comentario de arriba.
      });
    // Solo debe correr una vez al montar; no queremos repetir la consulta
    // cada vez que la persona escribe.
  }, []);

  function goToDashboard() {
    // Antes mandaba siempre a "/proveedores" -- ahora vuelve a la última
    // sección visitada (o Clientes, si es la primera vez). Ver
    // src/lib/last-section.ts.
    router.replace(destinoAlEntrar());
  }

  /**
   * Maneja el submit del paso de correo (botón "Enviar código" / Enter):
   * primero le pregunta a Nexit_Back si ese correo ya tiene contraseña
   * configurada (docs/30) y, si es así, salta directo al paso de contraseña
   * en vez de mandar un código -- sin que la persona tenga que saber de
   * antemano cuál de los dos botones usar. Si la consulta falla (backend
   * caído, sin red, etc.) sigue con el envío de código de siempre: ese flujo
   * no depende de Nexit_Back y nunca debe quedar bloqueado por él.
   */
  async function manejarContinuarConCorreo() {
    if (submitting) return; // Enter repetido o doble clic: no mandar dos veces
    setError(null);
    if (!email.trim()) return setError("Escribe tu correo.");
    if (!esDominioPermitido(email)) return setError(mensajeDominioNoPermitido());
    if (prefiereCodigo) return enviarCodigo();
    setSubmitting(true);
    let tieneContrasena = false;
    try {
      tieneContrasena = (await authApi.estadoCuenta(email.trim())).tieneContrasena;
    } catch (err) {
      // Si no se pudo confirmar porque se agoto el limite de peticiones (mucha gente de la
      // misma oficina consultando "estado-cuenta" a la vez, ver docs/30 y appsettings.Production),
      // NO seguimos con el camino de "primera vez": eso terminaria en la pantalla de crear
      // contrasena y le pisaria la que ya tiene a alguien que sí la configuro antes -- justo el
      // bug reportado 2026-09-18. Se le avisa y se la manda al enlace manual de abajo en vez de
      // adivinar. Cualquier otra falla (backend caido, sin red) sigue degradandose con gracia al
      // envio de codigo, como antes -- ese caso no arriesga pisarle la contrasena a nadie.
      if (err instanceof ApiError && err.statusCode === 429) {
        setSubmitting(false);
        setError(
          "Hay mucha gente entrando a la vez y no pudimos confirmar tu cuenta. Si ya tienes contraseña, usa \"¿Ya tienes contraseña?\" abajo, o espera un momento y vuelve a intentar.",
        );
        return;
      }
    }
    if (tieneContrasena) {
      setSubmitting(false);
      setStep("password");
      return;
    }
    await enviarCodigo();
  }

  async function enviarCodigo() {
    setError(null);
    if (!email.trim()) return setError("Escribe tu correo.");
    if (!esDominioPermitido(email)) return setError(mensajeDominioNoPermitido());
    setSubmitting(true);
    const { error: err } = await supabase.auth.signInWithOtp({ email: email.trim() });
    setSubmitting(false);
    if (err) return setError(traducirErrorAuth(err));
    pushToast("Te enviamos un código de 6 dígitos a tu correo", "info");
    setStep("otp");
  }

  async function verificarCodigo() {
    if (submitting) return; // Enter repetido o doble clic: no mandar dos veces
    setError(null);
    if (!code.trim()) return setError("Escribe el código que te llegó por correo.");
    setSubmitting(true);
    const { data, error: err } = await supabase.auth.verifyOtp({ email: email.trim(), token: normalizarCodigo(code), type: "email" });
    setSubmitting(false);
    if (err) return setError(traducirErrorAuth(err));
    setCode("");
    // Si esta cuenta ya creó su contraseña antes (aunque el backend todavía no lo sepa, por ejemplo
    // porque no había terminado su registro), no se la volvemos a pedir: ver password-status.ts.
    if (tieneContrasenaMarcada(data.user ?? data.session?.user)) {
      rememberEmail(email.trim());
      await confirmarContrasenaEnBackend();
      goToDashboard();
      return;
    }
    setStep("create-password");
  }

  async function crearContrasena() {
    if (submitting) return; // Enter repetido o doble clic: no mandar dos veces
    setError(null);
    const validationError = validatePassword(password, confirmPassword);
    if (validationError) return setError(validationError);
    setSubmitting(true);
    // La marca `password_set` viaja en el mismo updateUser: así queda guardada aunque esta persona
    // todavía no tenga perfil (el backend solo puede marcarla cuando ya existe su fila en `usuarios`).
    // Si ya tenía esa misma contraseña, se acepta (ver guardarContrasena).
    const err = await guardarContrasena(supabase, password);
    setSubmitting(false);
    if (err) return setError(traducirErrorAuth(err));
    rememberEmail(email.trim());
    // Best-effort (docs/30): marca la cuenta como "recurrente" para la próxima vez. Si falla, no
    // bloquea el login -- el enlace manual de respaldo sigue disponible.
    await confirmarContrasenaEnBackend();
    pushToast("Contraseña creada", "success");
    goToDashboard();
  }

  async function iniciarConContrasena() {
    if (submitting) return; // Enter repetido o doble clic: no mandar dos veces
    setError(null);
    if (!email.trim()) return setError("Escribe tu correo.");
    if (!password) return setError("Escribe tu contraseña.");
    setSubmitting(true);
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setSubmitting(false);
    if (err) return setError(traducirErrorAuth(err));
    rememberEmail(email.trim());
    if (marcaPorVerificar) void confirmarContrasenaEnBackend();
    goToDashboard();
  }

  async function solicitarRecuperacion() {
    if (submitting) return; // Enter repetido o doble clic: no mandar dos veces
    setError(null);
    if (!email.trim()) return setError("Escribe tu correo.");
    if (!esDominioPermitido(email)) return setError(mensajeDominioNoPermitido());
    setSubmitting(true);
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim());
    setSubmitting(false);
    if (err) return setError(traducirErrorAuth(err));
    pushToast("Te enviamos un código de recuperación a tu correo", "info");
    setStep("recover-code");
  }

  async function verificarCodigoRecuperacion() {
    if (submitting) return; // Enter repetido o doble clic: no mandar dos veces
    setError(null);
    if (!code.trim()) return setError("Escribe el código que te llegó por correo.");
    setSubmitting(true);
    const { error: err } = await supabase.auth.verifyOtp({ email: email.trim(), token: normalizarCodigo(code), type: "recovery" });
    setSubmitting(false);
    if (err) return setError(traducirErrorAuth(err));
    setCode("");
    setStep("recover-password");
  }

  async function guardarNuevaContrasena() {
    if (submitting) return; // Enter repetido o doble clic: no mandar dos veces
    setError(null);
    const validationError = validatePassword(password, confirmPassword);
    if (validationError) return setError(validationError);
    setSubmitting(true);
    const { error: err } = await supabase.auth.updateUser({ password, data: PASSWORD_SET_METADATA });
    setSubmitting(false);
    if (err) return setError(traducirErrorAuth(err));
    // Best-effort (docs/30) -- ver comentario de crearContrasena().
    await confirmarContrasenaEnBackend();
    pushToast("Contraseña actualizada", "success");
    goToDashboard();
  }

  return (
    <>
      <Intro />
      <AuthShell>
          {/* Va arriba de cualquier paso: si el correo recordado ya tiene contraseña, la pantalla
              abre directo en "Bienvenido de nuevo" y antes el aviso no se veía. */}
          {avisoCuentaInactiva && (
            <div role="alert" className="mb-5 rounded-[var(--radius-md)] border border-red/30 bg-red-light px-3.5 py-3 text-[13px] leading-[1.5] text-red">
              Tu cuenta está desactivada, así que se cerró la sesión. Si crees que es un error, habla con un administrador.
            </div>
          )}
          {invitacionEnlace === "abriendo" && (
            <div role="status" className="mb-5 rounded-[var(--radius-md)] border border-border bg-surface px-3.5 py-3 text-[13px] leading-[1.5] text-text-2">
              Abriendo tu invitación…
            </div>
          )}
          {invitacionEnlace === "vencido" && (
            <div role="alert" className="mb-5 rounded-[var(--radius-md)] border border-border bg-surface px-3.5 py-3 text-[13px] leading-[1.5] text-text-2">
              El enlace de tu correo ya se usó o venció, pero tu invitación sigue en pie: escribe tu correo y te enviamos un código para entrar.
            </div>
          )}
          {step === "email" && (
            <>
              <div className="mb-1.5 text-[30px] font-semibold leading-[1.1] tracking-[-0.03em]">Bienvenido</div>
              <div className="mb-6 text-[15px] text-text-3">Inicia sesión en el sistema con tu cuenta corporativa.</div>
              <Field label="Correo" error={error ?? undefined}>
                <EmailInput
                  invalid={!!error}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nombre@agencianextmkt.com"
                  onKeyDown={(e) => e.key === "Enter" && manejarContinuarConCorreo()}
                />
              </Field>
              <Button
                variant="primary"
                className="w-full justify-center h-[50px] !text-[15px]"
                onClick={manejarContinuarConCorreo}
                disabled={submitting}
              >
                {submitting ? (
                  <Spinner label="Enviando…" />
                ) : (
                  <>
                    Enviar código
                    <ArrowRight size={15} strokeWidth={2} className={styles.arrowIcon} />
                  </>
                )}
              </Button>
              <button type="button"
                className="mt-4 block w-full cursor-pointer text-center text-[13px] text-text-3 hover:underline"
                onClick={() => {
                  setError(null);
                  setMarcaPorVerificar(true);
                  setStep("password");
                }}
              >
                ¿Ya tienes contraseña? <span className="font-medium text-text">Inicia sesión</span>
              </button>
            </>
          )}

          {step === "otp" && (
            <>
              <div className="mb-1.5 text-[30px] font-semibold leading-[1.1] tracking-[-0.03em]">Escribe tu código</div>
              <div className="mb-6 text-[15px] text-text-3">Te llegó un código de 6 dígitos a {email}</div>
              <Field label="Código" error={error ?? undefined}>
                <Input
                  invalid={!!error}
                  style={{ height: 48, padding: "0 14px", fontSize: 16 }}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="000000"
                  onKeyDown={(e) => e.key === "Enter" && verificarCodigo()}
                />
              </Field>
              <Button
                variant="primary"
                className="w-full justify-center h-[50px] !text-[15px]"
                onClick={verificarCodigo}
                disabled={submitting}
              >
                {submitting ? (
                  <Spinner label="Verificando…" />
                ) : (
                  <>
                    Verificar código
                    <ArrowRight size={15} strokeWidth={2} className={styles.arrowIcon} />
                  </>
                )}
              </Button>
              <button type="button" className="mt-3.5 block w-full cursor-pointer text-center text-xs text-text hover:underline" onClick={() => !submitting && enviarCodigo()}>
                Reenviar código
              </button>
              <button type="button"
                className="mt-1.5 block w-full cursor-pointer text-center text-xs text-text-3 hover:underline"
                onClick={() => {
                  setError(null);
                  setStep("email");
                }}
              >
                Volver
              </button>
            </>
          )}

          {(step === "create-password" || step === "recover-password") && (
            <>
              <div className="mb-1.5 text-[30px] font-semibold leading-[1.1] tracking-[-0.03em]">
                {step === "create-password" ? "Crea tu contraseña" : "Elige tu nueva contraseña"}
              </div>
              <div className="mb-6 text-[15px] text-text-3">
                Mínimo 10 caracteres, con mayúscula, minúscula, número y símbolo
              </div>
              <Field label="Contraseña">
                <PasswordInput
                  invalid={!!error}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Tu nueva contraseña"
                />
              </Field>
              <Field label="Repite tu contraseña" error={error ?? undefined}>
                <PasswordInput
                  invalid={!!error}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repite tu nueva contraseña"
                  onKeyDown={(e) =>
                    e.key === "Enter" && (step === "create-password" ? crearContrasena() : guardarNuevaContrasena())
                  }
                />
              </Field>
              <Button
                variant="primary"
                className="w-full justify-center h-[50px] !text-[15px]"
                onClick={step === "create-password" ? crearContrasena : guardarNuevaContrasena}
                disabled={submitting}
              >
                {submitting ? (
                  <Spinner label="Guardando…" />
                ) : (
                  <>
                    Guardar contraseña
                    <ArrowRight size={15} strokeWidth={2} className={styles.arrowIcon} />
                  </>
                )}
              </Button>
            </>
          )}

          {step === "password" && (
            <>
              <div className="mb-1.5 text-[30px] font-semibold leading-[1.1] tracking-[-0.03em]">Bienvenido de nuevo</div>
              <div className="mb-6 text-[15px] text-text-3">Inicia sesión en el sistema con tu cuenta corporativa.</div>
              <Field label="Correo">
                <EmailInput
                  invalid={!!error}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nombre@agencianextmkt.com"
                />
              </Field>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="block text-xs font-medium text-text-2">Contraseña</label>
                <button type="button"
                  className="cursor-pointer text-xs text-text hover:underline"
                  onClick={() => {
                    setError(null);
                    setPassword("");
                    setStep("recover-request");
                  }}
                >
                  ¿La olvidaste?
                </button>
              </div>
              <div className="mb-3.5">
                <PasswordInput
                  invalid={!!error}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Tu contraseña"
                  onKeyDown={(e) => e.key === "Enter" && iniciarConContrasena()}
                />
                {error && <div className="mt-1 text-xs text-red">{error}</div>}
              </div>
              <Button
                variant="primary"
                className="w-full justify-center h-[50px] !text-[15px]"
                onClick={iniciarConContrasena}
                disabled={submitting}
              >
                {submitting ? (
                  <Spinner label="Ingresando…" />
                ) : (
                  <>
                    Iniciar sesión
                    <ArrowRight size={15} strokeWidth={2} className={styles.arrowIcon} />
                  </>
                )}
              </Button>
              <button type="button"
                className="mt-3.5 block w-full cursor-pointer text-center text-xs text-text hover:underline"
                onClick={() => {
                  setError(null);
                  setPassword("");
                  setPrefiereCodigo(true);
                  setStep("email");
                }}
              >
                ¿Prefieres iniciar con código?
              </button>
            </>
          )}

          {step === "recover-request" && (
            <>
              <div className="mb-1.5 text-[30px] font-semibold leading-[1.1] tracking-[-0.03em]">Recuperar contraseña</div>
              <div className="mb-6 text-[15px] text-text-3">Te mandamos un código para elegir una nueva</div>
              <Field label="Correo" error={error ?? undefined}>
                <EmailInput
                  invalid={!!error}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nombre@agencianextmkt.com"
                  onKeyDown={(e) => e.key === "Enter" && solicitarRecuperacion()}
                />
              </Field>
              <Button
                variant="primary"
                className="w-full justify-center h-[50px] !text-[15px]"
                onClick={solicitarRecuperacion}
                disabled={submitting}
              >
                {submitting ? (
                  <Spinner label="Enviando…" />
                ) : (
                  <>
                    Enviar código de recuperación
                    <ArrowRight size={15} strokeWidth={2} className={styles.arrowIcon} />
                  </>
                )}
              </Button>
              <button type="button"
                className="mt-3.5 block w-full cursor-pointer text-center text-xs text-text-3 hover:underline"
                onClick={() => {
                  setError(null);
                  setStep("password");
                }}
              >
                Volver
              </button>
            </>
          )}

          {step === "recover-code" && (
            <>
              <div className="mb-1.5 text-[30px] font-semibold leading-[1.1] tracking-[-0.03em]">Escribe tu código</div>
              <div className="mb-6 text-[15px] text-text-3">Te llegó un código de recuperación a {email}</div>
              <Field label="Código" error={error ?? undefined}>
                <Input
                  invalid={!!error}
                  style={{ height: 48, padding: "0 14px", fontSize: 16 }}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="000000"
                  onKeyDown={(e) => e.key === "Enter" && verificarCodigoRecuperacion()}
                />
              </Field>
              <Button
                variant="primary"
                className="w-full justify-center h-[50px] !text-[15px]"
                onClick={verificarCodigoRecuperacion}
                disabled={submitting}
              >
                {submitting ? (
                  <Spinner label="Verificando…" />
                ) : (
                  <>
                    Verificar código
                    <ArrowRight size={15} strokeWidth={2} className={styles.arrowIcon} />
                  </>
                )}
              </Button>
              <button type="button" className="mt-3.5 block w-full cursor-pointer text-center text-xs text-text hover:underline" onClick={solicitarRecuperacion}>
                Reenviar código
              </button>
              <button
                type="button"
                className="mt-1.5 block w-full cursor-pointer text-center text-xs text-text-3 hover:underline"
                onClick={() => {
                  setError(null);
                  setCode("");
                  setStep("recover-request");
                }}
              >
                Volver
              </button>
            </>
          )}
      </AuthShell>
    </>
  );
}
