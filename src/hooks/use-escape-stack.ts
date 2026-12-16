"use client";

import { useEffect, useRef } from "react";

/**
 * Paneles y modales abiertos, en el orden en que se abrieron. Con uno encima de otro (un aviso
 * sobre un formulario, un formulario sobre un detalle), Escape cierra solo el de arriba: si
 * cerrara todos, se perdería lo que estaba escrito en el de abajo.
 */
const pilaAbiertos: symbol[] = [];

/** Cierra con Escape mientras `open` es true, respetando la pila de arriba. */
export function useCerrarConEscape(open: boolean, onClose: () => void) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const id = Symbol("capa");
    pilaAbiertos.push(id);
    const onKey = (e: KeyboardEvent) => {
      // Un control que ya usó la tecla (un desplegable abierto, por ejemplo) no cierra el panel.
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (pilaAbiertos[pilaAbiertos.length - 1] === id) onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      const i = pilaAbiertos.indexOf(id);
      if (i >= 0) pilaAbiertos.splice(i, 1);
    };
  }, [open]);
}
