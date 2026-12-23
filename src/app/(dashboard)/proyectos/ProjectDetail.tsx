"use client";

import { useOpciones } from "@/store/config-store";
import { useEffect, useState } from "react";
import { ExternalLink, MessageCircle, Pencil, Plus } from "lucide-react";
import { Avatar, Badge, Dropdown, Stars } from "@/components/ui/primitives";
import {
  DetailBox,
  DetailRow,
  Drawer,
  DrawerCloseButton,
  DrawerExpandButton,
  DrawerFooter,
  DrawerHeader,
  DrawerIconButton,
} from "@/components/ui/Drawer";
import { StarRatingRapida } from "@/components/ui/StarRating";
import { EntityAttachments } from "@/components/ui/EntityAttachments";
import { HistorialTimeline } from "@/components/ui/HistorialTimeline";
import { Textarea } from "@/components/ui/form";
import { AREA_SEGUIMIENTO_COLORS, PROJECT_STATUS_COLORS, PROVIDER_STATUS_COLORS, statusColor } from "@/lib/constants";
import { fmtDateLong } from "@/lib/format";
import { puntuacionDe } from "@/lib/puntuacion";
import { textos } from "@/lib/textos";
import { historialApi } from "@/services/api/historial-service";
import { proyectoAdjuntosApi } from "@/services/api/proyecto-adjuntos-service";
import { proyectosApi } from "@/services/api/proyectos-service";
import { usuariosApi } from "@/services/api/usuarios-service";
import { useAuthStore } from "@/store/auth-store";
import { useCatalogosStore } from "@/store/catalogos-store";
import { useClientesStore } from "@/store/clientes-store";
import { formatMoney } from "@/lib/money";
import { useUiStore } from "@/store/ui-store";
import type { HistorialCambio, Proveedor, Proyecto, SeguimientoProyecto } from "@/types/api";

// Debe calzar EXACTO con `Areas` en Nexit_Back/.../Validators/Proyectos/ProyectoValidators.cs
// (CrearSeguimientoProyectoValidator) -- si no coincide, agregar la entrada a la bitácora
// falla en el backend con "El área de seguimiento no es válida.".

/**
 * Sin botón de eliminar: aquí solo se mira y se puede editar. Eliminar (o
 * pedirlo) vive dentro del formulario de edición -- ver ProjectFormModal.
 */
export function ProjectDetail({
  project,
  providers,
  onClose,
  onEdit,
  onCalificarProveedor,
}: {
  project: Proyecto | null;
  providers: Proveedor[];
  onClose: () => void;
  onEdit: () => void;
  /** Guarda las estrellas de un proveedor en este proyecto (null las quita). */
  onCalificarProveedor: (proveedor: Proveedor, calificacion: number | null) => Promise<void>;
}) {
  const user = useAuthStore((s) => s.user);
  const [calificandoId, setCalificandoId] = useState<string | null>(null);
  const { estadosProyecto, categoriasProveedor, fetchBase } = useCatalogosStore();
  const { items: clientes, fetchAll: fetchClientes } = useClientesStore();
  const [historial, setHistorial] = useState<HistorialCambio[]>([]);
  const [historialCargando, setHistorialCargando] = useState(false);
  // Alicia 2026-09-08: "que lo pueda agrandar un poquito" -- el panel de
  // detalle empieza angosto (520px) y se puede agrandar con un clic.
  const [wide, setWide] = useState(false);
  // Alicia 2026-09-08: "que aparezca toda la información... hay mucha
  // información cuando lo editamos, pero nunca la vemos directamente" --
  // el gerente responsable se podía asignar en el formulario pero nunca
  // se mostraba acá. `getById` (a diferencia de `list`) lo puede pedir
  // cualquier usuario autenticado, no solo admin/super_admin -- ver
  // usuarios-service.ts.
  const [gerenteNombre, setGerenteNombre] = useState<string | null>(null);

  useEffect(() => {
    fetchBase();
    fetchClientes();
  }, [fetchBase, fetchClientes]);

  useEffect(() => {
    if (!project?.gerenteId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- limpia el gerente del proyecto anterior al cerrar el drawer o si no tiene uno asignado
      setGerenteNombre(null);
      return;
    }
    let cancelado = false;
    usuariosApi
      .getById(project.gerenteId)
      .then((u) => {
        if (!cancelado) setGerenteNombre(`${u.nombre} ${u.apellido}`.trim());
      })
      .catch(() => {
        if (!cancelado) setGerenteNombre(null);
      });
    return () => {
      cancelado = true;
    };
  }, [project?.gerenteId]);

  // Historial de cambios (docs/19/20) -- mismo patrón que ClienteDetail, la pantalla
  // que lo estrenó; a Proveedores y Proyectos nunca les había llegado esta sección
  // aunque el backend ya registra los cambios de las 3 entidades por igual.
  useEffect(() => {
    if (!project) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- limpia el historial del proyecto anterior al cerrar el drawer
      setHistorial([]);
      return;
    }
    let cancelado = false;
    setHistorialCargando(true);
    historialApi
      .porEntidad("proyecto", project.id)
      .then((rows) => {
        if (!cancelado) setHistorial(rows);
      })
      .catch(() => {
        if (!cancelado) setHistorial([]);
      })
      .finally(() => {
        if (!cancelado) setHistorialCargando(false);
      });
    return () => {
      cancelado = true;
    };
  }, [project]);

  if (!project) return <Drawer open={false} onClose={onClose} size="detail"><></></Drawer>;

  const estadoNombre = estadosProyecto.find((e) => e.id === project.estadoId)?.nombre ?? "—";
  const cliente = clientes.find((c) => c.id === project.clienteId) ?? null;
  const st = statusColor(PROJECT_STATUS_COLORS, estadoNombre);
  const assigned = project.proveedorIds.map((id) => providers.find((p) => p.id === id)).filter((p): p is Proveedor => Boolean(p));
  // Misma regla que el back: el Project Manager del proyecto o un administrador.
  const puedeCalificar = Boolean(user && (user.id === project.gerenteId || user.rol === "admin" || user.rol === "super_admin"));
  const calificacionDe = (id: string) => project.calificacionesProveedores?.find((c) => c.proveedorId === id)?.calificacion ?? null;
  async function calificar(p: Proveedor, n: number | null) {
    if (calificandoId) return;
    setCalificandoId(p.id);
    try {
      await onCalificarProveedor(p, n);
    } finally {
      setCalificandoId(null);
    }
  }
  const primerTelefono = cliente?.telefonos[0]?.telefono;
  const whatsappHref = primerTelefono ? `https://wa.me/${primerTelefono.replace(/[^\d]/g, "")}` : null;
  const primerEmail = cliente?.emails[0]?.email;
  const correoHref = primerEmail ? `mailto:${primerEmail}` : null;
  // fmtDateLong devuelve "—" sin fecha (nunca vacío), así que el "|| 'Sin fecha'" de antes no hacía nada.
  const fechaEventoLabel = project.fechaEvento ? fmtDateLong(project.fechaEvento.slice(0, 10)) : "Sin fecha";
  const fechaSolicitudLabel = project.fechaSolicitud ? fmtDateLong(project.fechaSolicitud.slice(0, 10)) : "Sin fecha";
  const facturaLabel = project.pagado
    ? `${project.numeroFactura || "Sin número"} · Pagada`
    : project.numeroFactura
      ? `${project.numeroFactura} · Sin pagar`
      : "Sin facturar";

  return (
    <Drawer open={Boolean(project)} onClose={onClose} etiqueta={`Proyecto: ${project.nombre || "(Sin nombre)"}`} size="detail" wide={wide}>
      <DrawerHeader>
        <div className="min-w-0 flex-1">
          <div className="text-lg font-semibold leading-tight tracking-[-0.025em]">{project.nombre || "(Sin nombre)"}</div>
          <div className="mt-[3px] text-[13px] text-text-3">{cliente?.nombre || "Sin cliente"}</div>
        </div>
        <div className="flex flex-shrink-0 gap-1.5">
          <DrawerExpandButton wide={wide} onToggle={() => setWide((w) => !w)} />
          <DrawerIconButton label="Editar proyecto" onClick={onEdit}>
            <Pencil size={15} strokeWidth={1.8} />
          </DrawerIconButton>
          <DrawerCloseButton onClose={onClose} />
        </div>
      </DrawerHeader>

      <div className="flex flex-1 flex-col gap-[18px] p-[22px]">
        <div className="flex flex-wrap items-center gap-2">
          <Badge bg={st.bg} color={st.c}>
            {estadoNombre}
          </Badge>
          {/* Sin fecha de evento no se muestra la etiqueta: antes salía una pastilla vacía con "—". */}
          {project.fechaEvento && (
            <Badge bg="var(--gray-light)" color="var(--text)">
              {fechaEventoLabel}
            </Badge>
          )}
          {(project.tipoProyecto || project.prioridad) && (
            <Badge bg="var(--gray-light)" color="var(--text)">
              {[project.tipoProyecto, project.prioridad].filter(Boolean).join(" · ")}
            </Badge>
          )}
        </div>

        {/* Alicia 2026-09-18: "quita la línea de avance, no nos interesa" -- fuera la barra de
            porcentaje; el resto de estos datos se reparte en dos cajas más claras en vez de una
            sola "Avance" que ya no tenía mucho que ver con lo que quedaba adentro. */}
        <DetailBox title="Fechas y ubicación">
          <DetailRow k="Solicitud" v={fechaSolicitudLabel} />
          <DetailRow k="Evento" v={fechaEventoLabel} />
          <DetailRow k="Ciudad" v={project.ciudad || "—"} />
          <DetailRow k="Sede Next" v={project.sedeNext || "—"} />
        </DetailBox>

        <DetailBox title="Propuesta y facturación">
          <DetailRow k="Propuesta" v={project.propuestaEstado || "—"} />
          {project.valor != null && <DetailRow k="Valor" v={formatMoney(project.valor, project.moneda)} />}
          <DetailRow k="Factura" v={facturaLabel} />
          {project.fechaPago && <DetailRow k="Fecha de pago" v={fmtDateLong(project.fechaPago.slice(0, 10))} />}
        </DetailBox>

        <DetailBox title="Equipo">
          <DetailRow k="Project Manager" v={gerenteNombre || "—"} />
          <DetailRow k="Persona de contacto" v={project.contactoProyecto || "—"} />
          {project.equipo.length === 0 ? (
            <DetailRow k="Miembros" v="—" />
          ) : (
            project.equipo.map((m, i) => <DetailRow key={m.id ?? i} k={m.rol || "Miembro"} v={m.nombre} />)
          )}
        </DetailBox>

        <DetailBox title="Proveedores asignados">
          {assigned.length === 0 ? (
            <p className="text-sm text-text-3">Sin proveedores asignados todavía.</p>
          ) : (
            <div className="flex flex-col">
              {puedeCalificar && <p className="pb-1 text-[12px] leading-relaxed text-text-3">{textos.proyectos.calificarProveedores}</p>}
              {assigned.map((p) => {
                const sc = statusColor(PROVIDER_STATUS_COLORS, p.estado);
                const catNombre = categoriasProveedor.find((c) => c.id === p.categoriaId)?.nombre;
                const nota = calificacionDe(p.id);
                const puntuacion = puntuacionDe(p);
                return (
                  <div key={p.id} className="flex flex-wrap items-center gap-2.5 border-b border-divider py-2.5 last:border-b-0">
                    <Avatar nombre={p.nombre} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px] font-medium">{p.nombre}</div>
                      <div className="truncate text-[11px] text-text-3">{[catNombre, puntuacion !== null && `${puntuacion}/5 en general`].filter(Boolean).join(" · ")}</div>
                    </div>
                    {puedeCalificar ? (
                      <StarRatingRapida
                        value={nota}
                        onCalificar={(n) => void calificar(p, n)}
                        guardando={calificandoId === p.id}
                        etiqueta={textos.proyectos.calificacionDe(p.nombre)}
                        etiquetaEstrella={(n) => textos.proyectos.calificarProveedorCon(p.nombre, n)}
                      />
                    ) : (
                      nota !== null && <Stars n={nota} />
                    )}
                    <Badge bg={sc.bg} color={sc.c} className="ml-1">
                      {p.estado}
                    </Badge>
                  </div>
                );
              })}
            </div>
          )}
        </DetailBox>

        {project.notas && (
          <DetailBox title="Notas internas">
            <p className="border-l-2 border-green pl-3 text-sm leading-relaxed text-text-2">{project.notas}</p>
          </DetailBox>
        )}

        <DetailBox title="Archivos y enlaces" tone="plain">
          <EntityAttachments entityId={project.id} api={proyectoAdjuntosApi} />
        </DetailBox>

        <DetailBox title="Nota interna" tone="plain">
          <Bitacora proyectoId={project.id} />
        </DetailBox>

        <DetailBox title="Historial de cambios" tone="plain">
          <HistorialTimeline cargando={historialCargando} historial={historial} />
        </DetailBox>
      </div>

      {(whatsappHref || correoHref) && <DrawerFooter>
        {whatsappHref && (
          <a
            href={whatsappHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-w-[130px] flex-1 items-center justify-center gap-2 rounded-[var(--radius-md)] bg-teal-mid px-3.5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-green hover:text-ink"
          >
            <MessageCircle size={15} strokeWidth={1.8} />
            Escribir al cliente
          </a>
        )}
        {correoHref && (
          <a
            href={correoHref}
            className="inline-flex min-w-[130px] flex-1 items-center justify-center gap-2 rounded-[var(--radius-md)] border border-border bg-transparent px-3.5 py-2.5 text-sm font-medium text-text transition-colors hover:border-text hover:bg-bg"
          >
            <ExternalLink size={15} strokeWidth={1.8} />
            Correo
          </a>
        )}
      </DrawerFooter>}
    </Drawer>
  );
}

function Bitacora({ proyectoId }: { proyectoId: string }) {
  const pushToast = useUiStore((s) => s.pushToast);
  const [entradas, setEntradas] = useState<SeguimientoProyecto[]>([]);
  const [loading, setLoading] = useState(true);
  const areas = useOpciones("area-seguimiento");
  const [area, setArea] = useState("General");
  const [nota, setNota] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial bitacora load on mount/proyectoId change
    setLoading(true);
    proyectosApi
      .listarSeguimiento(proyectoId)
      .then((items) => {
        if (!cancelled) setEntradas(items);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [proyectoId]);

  async function agregar() {
    if (!nota.trim()) return;
    setSaving(true);
    try {
      const creada = await proyectosApi.agregarSeguimiento(proyectoId, { area, nota: nota.trim() });
      setEntradas((prev) => [creada, ...prev]);
      setNota("");
      pushToast("Nota interna agregada", "success");
    } catch (err) {
      pushToast(err instanceof Error ? err.message : "No se pudo agregar la entrada", "danger");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 rounded-[var(--radius-lg)] border border-border bg-bg p-3">
        <Dropdown value={area} onChange={(v) => setArea(v || "General")} placeholder="Área" options={areas.map((a) => ({ value: a, label: a }))} />
        <Textarea value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Nueva nota interna…" className="!bg-surface" />
        <button
          type="button"
          disabled={saving || !nota.trim()}
          onClick={agregar}
          className="flex h-9 w-fit cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[var(--radius-md)] bg-teal-mid px-3 text-[13px] font-medium text-white transition-colors hover:bg-green hover:text-ink disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Plus size={14} strokeWidth={2} />
          {saving ? "Guardando…" : "Agregar nota"}
        </button>
      </div>

      {loading ? (
        <div className="py-1 text-sm text-text-3">Cargando notas internas…</div>
      ) : entradas.length === 0 ? (
        <div className="py-1 text-sm text-text-3">Todavía no hay notas internas.</div>
      ) : (
        // Alicia 2026-09-18: "hazla más útil... y más bonita" -- cada entrada en su propia
        // tarjetita con el área como badge de color (en vez de texto plano), así se distingue de
        // un vistazo sin tener que leer cada una; la más reciente primero (ya viene así del
        // backend, ver ConsultarSeguimientoProyectoUseCase).
        <div className="flex flex-col gap-2">
          {entradas.map((e) => {
            const ac = statusColor(AREA_SEGUIMIENTO_COLORS, e.area);
            return (
              <div key={e.id} className="rounded-[var(--radius-md)] border border-divider bg-bg px-3 py-2.5 text-[13px]">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <Badge bg={ac.bg} color={ac.c}>
                    {e.area}
                  </Badge>
                  <span className="ml-auto font-mono text-[10.5px] text-text-3">{fmtDateLong(e.fecha?.slice(0, 10))}</span>
                </div>
                <div className="leading-relaxed text-text-2">{e.nota}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
