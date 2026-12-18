"use client";

import { useEffect, useRef } from "react";
import { create } from "zustand";

/**
 * Atajos de una sola tecla (S, P, V, X, M, números…). WCAG 2.1.4 pide que se puedan
 * desactivar: quien dicta por voz o pulsa teclas sin querer los apaga desde el menú de la cuenta, y la
 * preferencia queda guardada en este navegador. Los atajos con Ctrl (Ctrl+K, Ctrl+Z) no dependen de esto.
 */
const CLAVE = "nexit:atajos";

interface AtajosState {
  activos: boolean;
  alternar: () => void;
}

function leerPreferencia(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(CLAVE) !== "off";
  } catch {
    return true;
  }
}

export const useAtajosStore = create<AtajosState>((set, get) => ({
  activos: leerPreferencia(),
  alternar: () => {
    const activos = !get().activos;
    try {
      window.localStorage.setItem(CLAVE, activos ? "on" : "off");
    } catch {
      // sin almacenamiento: vale solo para esta visita
    }
    set({ activos });
  },
}));

/** El foco está en algo donde se escribe: ahí las letras son texto, no atajos. */
export function esCampoDeTexto(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag !== "INPUT") return false;
  const tipo = (target as HTMLInputElement).type;
  return !["checkbox", "radio", "button", "submit", "reset"].includes(tipo);
}

/** Hay un modal, panel o menú abierto encima: los atajos de la lista de abajo no deben dispararse. */
function hayCapaAbierta(): boolean {
  if (typeof document === "undefined") return false;
  if (document.querySelector("[data-menu-rapido]")) return true;
  return Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"], [role="alertdialog"], dialog[open]')).some(
    (el) => !el.closest("[inert]") && el.getAttribute("aria-hidden") !== "true" && el.offsetParent !== null,
  );
}

/** Si la función devuelve `false`, la tecla no se consume (p. ej. flecha abajo en la última fila: la página baja). */
export type MapaAtajos = Record<string, (e: KeyboardEvent) => void | boolean>;

/**
 * Escucha atajos de una tecla mientras `habilitado` sea true. Las claves del mapa son `e.key` en
 * minúsculas ("s", "arrowdown", "enter", "1"…). No se disparan con Ctrl/Alt/⌘, dentro de un campo de texto,
 * con un modal o menú abierto. Desactivar los atajos apaga las letras, números y símbolos; las flechas,
 * Enter y Escape siguen, porque son la navegación normal.
 */
export function useAtajos(mapa: MapaAtajos, habilitado = true) {
  const ref = useRef(mapa);
  useEffect(() => {
    ref.current = mapa;
  });

  useEffect(() => {
    if (!habilitado) return;
    function onKey(e: KeyboardEvent) {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key.length === 1 && !useAtajosStore.getState().activos) return;
      if (esCampoDeTexto(e.target) || hayCapaAbierta()) return;
      const tecla = e.key.toLowerCase();
      // Enter sobre un botón o enlace es "pulsarlo", no el atajo de la lista.
      if (tecla === "enter" && e.target instanceof HTMLElement && e.target.closest("button, a, [role='button']")) return;
      const fn = ref.current[tecla];
      if (!fn) return;
      if (fn(e) !== false) e.preventDefault();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [habilitado]);
}
