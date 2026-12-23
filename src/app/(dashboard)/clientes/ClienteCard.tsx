"use client";

import { MapPin, Pencil } from "lucide-react";
import { Avatar } from "@/components/ui/primitives";
import { BotonEstado, CasillaSeleccion } from "@/components/ui/SeleccionRapida";
import { CLIENT_STATUS_COLORS, statusColor } from "@/lib/constants";
import { etiquetaEstadoCliente, textos } from "@/lib/textos";
import { useCatalogosStore } from "@/store/catalogos-store";
import type { Cliente } from "@/types/api";

/** Desde 2026-12-17 el estado se cambia desde la píldora sin abrir el cliente, la casilla lo suma a la
 *  selección múltiple y «+ Contacto» lleva directo al formulario cuando no tiene contacto. */
export function ClienteCard({
  cliente,
  onOpen,
  onEdit,
  seleccionado = false,
  onSeleccionar,
  onCambiarEstado,
  onAgregarContacto,
}: {
  cliente: Cliente;
  onOpen: () => void;
  onEdit: () => void;
  seleccionado?: boolean;
  onSeleccionar?: () => void;
  onCambiarEstado?: (ancla: HTMLElement) => void;
  onAgregarContacto?: () => void;
}) {
  const { paises, regionesPorPais, ciudadesPorRegion } = useCatalogosStore();
  const sc = statusColor(CLIENT_STATUS_COLORS, cliente.estado);
  // ClientesPage precarga región/ciudad para todos los países/regiones presentes en la lista
  // (ver su useEffect) para que esto resuelva "Ciudad · Departamento · País" sin pedirle un
  // fetch aparte a cada tarjeta. Si el cliente es de antes del catálogo (o nunca se le asignó),
  // cae al texto libre `ciudad`.
  const paisNombre = paises.find((p) => p.id === cliente.paisId)?.nombre;
  const regionNombre = regionesPorPais[cliente.paisId ?? ""]?.find((r) => r.id === cliente.regionId)?.nombre;
  const ciudadNombre = ciudadesPorRegion[cliente.regionId ?? ""]?.find((c) => c.id === cliente.ciudadId)?.nombre;
  const ubicacion = [ciudadNombre, regionNombre, paisNombre].filter(Boolean).join(" · ") || cliente.ciudad;

  return (
    <div
      // Con el mouse abre toda la tarjeta; con teclado o lector de pantalla se abre desde el nombre
      // (una tarjeta con role="button" no puede tener otros botones adentro).
      onClick={onOpen}
      className={`group flex cursor-pointer flex-col gap-3 rounded-[var(--radius-lg)] border bg-surface p-4 transition-[border-color,box-shadow] hover:border-text hover:shadow-[0_2px_14px_rgba(12,12,12,0.07)] ${seleccionado ? "border-text ring-1 ring-text" : "border-border"}`}
    >
      <div className="flex items-start gap-[11px]">
        <Avatar nombre={cliente.nombre} size="md" />
        <div className="min-w-0 flex-1">
          <button type="button" className="block max-w-full cursor-pointer text-left"><span className="block truncate text-[15px] font-semibold leading-tight tracking-[-0.015em]">{cliente.nombre}</span></button>
          <div className="mt-0.5 truncate text-xs text-text-3">{cliente.sector || "Sin sector"}</div>
        </div>
        {onSeleccionar && (
          <CasillaSeleccion
            marcada={seleccionado}
            onCambiar={onSeleccionar}
            etiqueta={textos.proyectos.seleccionar(cliente.nombre)}
            className={`mt-0.5 transition-opacity focus-visible:opacity-100 group-hover:opacity-100 ${seleccionado ? "opacity-100" : "opacity-0 [@media(hover:none)]:opacity-100"}`}
          />
        )}
      </div>

      {ubicacion && (
        <div className="flex items-center gap-[7px] text-[13px] text-text-2">
          <MapPin size={14} strokeWidth={1.8} className="flex-shrink-0 text-text-3" />
          <span className="truncate">{ubicacion}</span>
        </div>
      )}

      <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-divider pt-3">
        {onCambiarEstado ? (
          <BotonEstado etiqueta={etiquetaEstadoCliente(cliente.estado)} color={sc} onAbrir={onCambiarEstado} />
        ) : (
          <span className="inline-flex items-center rounded-[20px] px-[9px] py-[3px] text-[11px] font-medium" style={{ background: sc.bg, color: sc.c }}>
            {etiquetaEstadoCliente(cliente.estado)}
          </span>
        )}
        {cliente.contacto || !onAgregarContacto ? (
          <span className="min-w-0 flex-1 truncate text-xs text-text-3">{cliente.contacto || "Sin contacto"}</span>
        ) : (
          <span className="min-w-0 flex-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAgregarContacto();
              }}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && e.stopPropagation()}
              aria-label={textos.clientes.agregarContactoA(cliente.nombre)}
              className="inline-flex h-6 cursor-pointer items-center rounded-[var(--radius-md)] border border-dashed border-border-strong px-2 text-[12px] text-text-2 hover:border-text hover:text-text"
            >
              {textos.clientes.agregarContacto}
            </button>
          </span>
        )}
        <button
          type="button"
          aria-label={`Editar ${cliente.nombre}`}
          title="Editar este cliente"
          onClick={(event) => {
            event.stopPropagation();
            onEdit();
          }}
          className="flex h-[30px] w-[30px] flex-shrink-0 cursor-pointer items-center justify-center rounded-[var(--radius-md)] border border-border bg-transparent text-text-2 transition-colors hover:border-text hover:bg-ink hover:text-green"
        >
          <Pencil size={14} strokeWidth={1.8} />
        </button>
      </div>
    </div>
  );
}
