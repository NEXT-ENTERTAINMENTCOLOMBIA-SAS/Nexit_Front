"use client";

import { create } from "zustand";

export type ToastVariant = "success" | "info" | "danger";

/** Botón dentro del aviso (p. ej. «Deshacer» tras cambiar un estado sin abrir el registro). */
export interface ToastAccion {
  label: string;
  onClick: () => void;
}

export interface Toast {
  id: number;
  message: string;
  variant: ToastVariant;
  accion?: ToastAccion;
}

interface UiState {
  toasts: Toast[];
  /** Con `accion`, el aviso dura más (6 s) para dar tiempo de deshacer, y Ctrl+Z lo dispara. */
  pushToast: (message: string, variant?: ToastVariant, accion?: ToastAccion) => void;
  dismissToast: (id: number) => void;
  /** Ejecuta la acción del aviso más reciente que tenga una (Ctrl+Z). Devuelve si había alguna. */
  ejecutarUltimaAccion: () => boolean;
}

let counter = 0;
const DURACION = 2800;
const DURACION_CON_ACCION = 6000;

export const useUiStore = create<UiState>((set, get) => ({
  toasts: [],
  pushToast: (message, variant = "info", accion) => {
    counter += 1;
    const id = counter;
    set((state) => ({ toasts: [...state.toasts, { id, message, variant, ...(accion ? { accion } : {}) }] }));
    setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
    }, accion ? DURACION_CON_ACCION : DURACION);
  },
  dismissToast: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
  ejecutarUltimaAccion: () => {
    const conAccion = [...get().toasts].reverse().find((t) => t.accion);
    if (!conAccion?.accion) return false;
    get().dismissToast(conAccion.id);
    conAccion.accion.onClick();
    return true;
  },
}));
