"use client";

import { Pencil } from "lucide-react";
import { Avatar, Badge, CountryBadge, Stars, Tag } from "@/components/ui/primitives";
import { BotonEstado, CasillaSeleccion } from "@/components/ui/SeleccionRapida";
import { StarRatingRapida } from "@/components/ui/StarRating";
import { textos } from "@/lib/textos";
import { PROVIDER_STATUS_COLORS, statusColor } from "@/lib/constants";
import { useCatalogosStore } from "@/store/catalogos-store";
import type { Proveedor } from "@/types/api";

/** Desde 2026-12-17 el estado se cambia desde la píldora sin abrir el proveedor, la casilla lo suma a
 *  la selección múltiple y «+ Contacto» lleva directo al formulario cuando no tiene contacto. */
export function ProviderCard({
  provider,
  onOpen,
  onEdit,
  seleccionado = false,
  onSeleccionar,
  onCambiarEstado,
  onAgregarContacto,
  onCalificar,
  calificando = false,
}: {
  provider: Proveedor;
  onOpen: () => void;
  onEdit: () => void;
  seleccionado?: boolean;
  onSeleccionar?: () => void;
  onCambiarEstado?: (ancla: HTMLElement) => void;
  onAgregarContacto?: () => void;
  onCalificar?: (score: number | null) => void;
  calificando?: boolean;
}) {
  const { paises, categoriasProveedor, regionesPorPais, ciudadesPorRegion } = useCatalogosStore();
  const sc = statusColor(PROVIDER_STATUS_COLORS, provider.estado);
  const paisNombre = paises.find((p) => p.id === provider.paisId)?.nombre;
  const regionNombre = regionesPorPais[provider.paisId ?? ""]?.find((r) => r.id === provider.regionId)?.nombre;
  const ciudadNombre = ciudadesPorRegion[provider.regionId ?? ""]?.find((c) => c.id === provider.ciudadId)?.nombre;
  const categoriaNombre = categoriasProveedor.find((c) => c.id === provider.categoriaId)?.nombre;
  const ubicacion = [ciudadNombre, regionNombre].filter(Boolean).join(" · ");

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onOpen())}
      className={`group flex cursor-pointer flex-col gap-3 rounded-[var(--radius-lg)] border bg-surface p-4 transition-[border-color,box-shadow] hover:border-text hover:shadow-[0_2px_14px_rgba(12,12,12,0.07)] ${seleccionado ? "border-text ring-1 ring-text" : "border-border"}`}
    >
      <div className="flex items-start gap-[11px]">
        <Avatar nombre={provider.nombre} size="md" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-semibold leading-tight tracking-[-0.015em]">{provider.nombre}</div>
          <div className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-text-3">
            <CountryBadge pais={paisNombre} />
            <span className="truncate">{ubicacion || paisNombre || "Sin ubicación"}</span>
          </div>
        </div>
        {!onCalificar && typeof provider.score === "number" && <Stars n={provider.score} size={12} />}
        {onSeleccionar && (
          <CasillaSeleccion
            marcada={seleccionado}
            onCambiar={onSeleccionar}
            etiqueta={textos.proyectos.seleccionar(provider.nombre)}
            className={`mt-0.5 transition-opacity focus-visible:opacity-100 group-hover:opacity-100 ${seleccionado ? "opacity-100" : "opacity-0 [@media(hover:none)]:opacity-100"}`}
          />
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {onCambiarEstado ? (
          <BotonEstado etiqueta={provider.estado} color={sc} onAbrir={onCambiarEstado} />
        ) : (
          <Badge bg={sc.bg} color={sc.c}>
            {provider.estado}
          </Badge>
        )}
        {categoriaNombre && <Tag>{categoriaNombre}</Tag>}
        {onCalificar && (
          <span className="-mr-1 ml-auto">
            <StarRatingRapida
              value={provider.score}
              onCalificar={onCalificar}
              guardando={calificando}
              etiqueta={textos.proveedores.calificar(provider.nombre)}
              etiquetaEstrella={(n) => textos.proveedores.calificarCon(provider.nombre, n)}
            />
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-divider pt-3">
        {provider.contacto || !onAgregarContacto ? (
          <span className="min-w-0 flex-1 truncate text-xs text-text-3">{provider.contacto || "Sin contacto"}</span>
        ) : (
          <span className="min-w-0 flex-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAgregarContacto();
              }}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && e.stopPropagation()}
              aria-label={textos.proveedores.agregarContactoA(provider.nombre)}
              className="inline-flex h-6 cursor-pointer items-center rounded-[var(--radius-md)] border border-dashed border-border-strong px-2 text-[12px] text-text-2 hover:border-text hover:text-text"
            >
              {textos.proveedores.agregarContacto}
            </button>
          </span>
        )}
        <button
          type="button"
          aria-label={`Editar ${provider.nombre}`}
          title="Editar este proveedor"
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
