import { useCallback, useRef, useState } from "react";

/**
 * Guardado de un formulario: mientras responde el servidor no deja volver a guardar (un doble clic
 * registraba dos veces) y, si falla, el motivo se queda a la vista en vez de irse con el aviso.
 * `accion` devuelve el motivo si no se pudo guardar. `guardar` responde si salió bien.
 */
export function useGuardado() {
  const [guardando, setGuardando] = useState(false);
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null);
  const enCurso = useRef(false);

  const guardar = useCallback(async (accion: () => Promise<string | void> | string | void) => {
    if (enCurso.current) return false;
    enCurso.current = true;
    setGuardando(true);
    setErrorGuardado(null);
    try {
      const motivo = await accion();
      setErrorGuardado(motivo || null);
      return !motivo;
    } finally {
      enCurso.current = false;
      setGuardando(false);
    }
  }, []);

  const limpiarErrorGuardado = useCallback(() => setErrorGuardado(null), []);
  return { guardando, errorGuardado, guardar, limpiarErrorGuardado };
}
