"use client";

import { useEffect, useState, type RefObject } from "react";
import { Plus, X } from "lucide-react";
import { textos } from "@/lib/textos";

const t = textos.inicio;

interface Tarea {
  id: string;
  texto: string;
  hecha: boolean;
}

/**
 * Pendientes personales. Nexit_Back no tiene todavía dónde guardar tareas, así que viven en este
 * navegador (una lista por persona) y se dice en pantalla. Cuando exista el endpoint se cambia solo
 * `leer`/`escribir`.
 */
function clave(usuarioId: string) {
  return `nexit:tareas:${usuarioId}`;
}
function leer(usuarioId: string): Tarea[] {
  try {
    const crudo = window.localStorage.getItem(clave(usuarioId));
    const lista = crudo ? (JSON.parse(crudo) as Tarea[]) : [];
    return Array.isArray(lista) ? lista.filter((x) => typeof x?.texto === "string") : [];
  } catch {
    return [];
  }
}
function escribir(usuarioId: string, tareas: Tarea[]) {
  try {
    window.localStorage.setItem(clave(usuarioId), JSON.stringify(tareas));
  } catch {
    // sin almacenamiento: la lista vale solo para esta visita
  }
}

export function MisTareas({ usuarioId, inputRef }: { usuarioId: string; inputRef: RefObject<HTMLInputElement | null> }) {
  const [tareas, setTareas] = useState<Tarea[]>([]);
  const [nueva, setNueva] = useState("");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga la lista guardada al montar
    setTareas(leer(usuarioId));
  }, [usuarioId]);

  function guardar(lista: Tarea[]) {
    setTareas(lista);
    escribir(usuarioId, lista);
  }

  function agregar() {
    const texto = nueva.trim();
    if (!texto) return;
    guardar([{ id: `${Date.now()}`, texto, hecha: false }, ...tareas]);
    setNueva("");
  }

  // Las hechas bajan al final, para que arriba quede lo que falta.
  const ordenadas = [...tareas.filter((x) => !x.hecha), ...tareas.filter((x) => x.hecha)];

  return (
    <section aria-labelledby="mis-tareas" className="overflow-hidden rounded-[var(--radius-lg)] border border-border bg-surface">
      <div className="flex items-center gap-2 px-4 pb-2.5 pt-3.5">
        <h2 id="mis-tareas" className="text-[15px] font-semibold">
          {t.misTareas}
        </h2>
        <span className="rounded-[20px] bg-gray-light px-2 py-[3px] text-[11px] font-medium text-text-2" title={t.misTareasAyuda}>
          {t.misTareasSoloTu}
        </span>
        <span className="ml-auto text-[12px] text-text-3">
          <kbd className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[3px] border border-border border-b-2 px-1 font-mono text-[10.5px] text-text-2">A</kbd> agregar
        </span>
      </div>
      <form
        className="mx-4 mb-2.5 flex h-9 items-center gap-2 rounded-[var(--radius-md)] border border-border px-2.5 focus-within:border-text"
        onSubmit={(e) => {
          e.preventDefault();
          agregar();
        }}
      >
        <Plus size={14} strokeWidth={2} className="flex-shrink-0 text-text-3" aria-hidden />
        <input
          ref={inputRef}
          value={nueva}
          onChange={(e) => setNueva(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") (e.target as HTMLInputElement).blur();
          }}
          aria-label={t.misTareasNueva}
          aria-keyshortcuts="A"
          placeholder={t.misTareasPlaceholder}
          maxLength={200}
          className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-text-3"
        />
      </form>
      {ordenadas.length === 0 ? (
        <p className="px-4 pb-4 text-[12.5px] text-text-3">{t.misTareasVacio}</p>
      ) : (
        <ul className="max-h-[220px] overflow-y-auto">
          {ordenadas.map((tarea) => (
            <li key={tarea.id} className="group flex items-center gap-2.5 border-t border-divider px-4 py-2 text-[13px]">
              <input
                type="checkbox"
                checked={tarea.hecha}
                onChange={() => guardar(tareas.map((x) => (x.id === tarea.id ? { ...x, hecha: !x.hecha } : x)))}
                aria-label={t.misTareasHecha(tarea.texto)}
                className="h-[15px] w-[15px] flex-shrink-0 cursor-pointer accent-[var(--text)]"
              />
              <span className={`min-w-0 flex-1 truncate ${tarea.hecha ? "text-text-3 line-through" : ""}`} title={tarea.texto}>
                {tarea.texto}
              </span>
              <button
                type="button"
                onClick={() => guardar(tareas.filter((x) => x.id !== tarea.id))}
                aria-label={t.misTareasBorrar(tarea.texto)}
                className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-[3px] text-text-3 opacity-0 transition-opacity hover:bg-gray-light hover:text-text focus-visible:opacity-100 group-hover:opacity-100"
              >
                <X size={13} strokeWidth={2} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
