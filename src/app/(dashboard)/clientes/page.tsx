"use client";

import { useSearchParams } from "next/navigation";
import { useLiveRefresh } from "@/hooks/use-live-refresh";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Building2, LayoutGrid, Pencil, Rows3 } from "lucide-react";
import {
  ActiveFilters,
  Avatar,
  Dropdown,
  EmptyState,
  Pagination,
  StatCard,
  TabButton,
  TabsShell,
  Tag,
  type FilterChip,
} from "@/components/ui/primitives";
import { DeleteOrRequestButton } from "@/components/ui/DeleteAction";
import { MenuRapido } from "@/components/ui/MenuRapido";
import { BarraSeleccion, BotonBarra, BotonEstado, CasillaSeleccion } from "@/components/ui/SeleccionRapida";
import { useCambiosRapidos } from "@/hooks/use-cambios-rapidos";
import { sinMetadatos } from "@/lib/cambio-rapido";
import { coincide } from "@/lib/buscar";
import { etiquetaEstadoCliente, textos } from "@/lib/textos";
import { ConflictoEdicionDialog } from "@/components/ui/ConflictoEdicionDialog";
import { esConflictoDeEdicion } from "@/lib/concurrency";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ApiError } from "@/lib/api-client";
import { SkeletonCards } from "@/components/ui/Skeleton";
import { RowAction, Table, Td, Th, Thead, Tr } from "@/components/ui/Table";
import { CLIENTE_ESTADOS, CLIENT_STATUS_COLORS, ESTADOS_PROYECTO_TERMINALES, statusColor } from "@/lib/constants";
import { useAuthStore } from "@/store/auth-store";
import { useCatalogosStore } from "@/store/catalogos-store";
import { useClientesStore } from "@/store/clientes-store";
import { readFilterState, writeFilterState } from "@/hooks/use-filter-state";
import type { SearchSuggestion } from "@/store/page-toolbar-store";
import { useGridColumns } from "@/hooks/use-grid-columns";
import { useProjectsStore } from "@/store/projects-store";
import { usuariosApi } from "@/services/api/usuarios-service";
import { usePageToolbarStore } from "@/store/page-toolbar-store";
import { useUiStore } from "@/store/ui-store";
import { clientesApi } from "@/services/api/clientes-service";
import { clienteAdjuntosApi } from "@/services/api/cliente-adjuntos-service";
import type { PendingAttachment } from "@/components/ui/EntityAttachments";
import type { Cliente, ClienteInput } from "@/types/api";
import { ClienteCard } from "./ClienteCard";
import { ClienteFormModal } from "./ClienteFormModal";
import { ClienteDetail } from "./ClienteDetail";
import styles from "@/styles/dashboard.module.css";

export default function ClientesPage() {
  const { items: clientes, loading, error, fetchAll, refresh, addCliente, updateCliente, removeCliente } = useClientesStore();
  const { items: proyectos, fetchAll: fetchProyectos } = useProjectsStore();
  const { paises, regionesPorPais, ciudadesPorRegion, estadosProyecto, fetchBase, fetchRegiones, fetchCiudades } = useCatalogosStore();
  const pushToast = useUiStore((s) => s.pushToast);
  const authUser = useAuthStore((s) => s.user);
  const setToolbar = usePageToolbarStore((s) => s.setToolbar);
  const clearToolbar = usePageToolbarStore((s) => s.clearToolbar);
  const esAdmin = authUser?.rol === "admin" || authUser?.rol === "super_admin";

  useEffect(() => {
    fetchAll();
    fetchProyectos();
    fetchBase();
  }, [fetchAll, fetchProyectos, fetchBase]);

  // Precarga región/ciudad para cada país/región presente en la lista, así las tarjetas y la
  // tabla pueden resolver "Ciudad · Departamento · País" sin que cada una pida su propio fetch
  // (fetchRegiones/fetchCiudades cachean por id, así que repetir la llamada no cuesta nada).
  useEffect(() => {
    const paisIds = [...new Set(clientes.map((c) => c.paisId).filter((id): id is string => Boolean(id)))];
    paisIds.forEach((id) => fetchRegiones(id));
  }, [clientes, fetchRegiones]);

  useEffect(() => {
    const regionIds = [...new Set(clientes.map((c) => c.regionId).filter((id): id is string => Boolean(id)))];
    regionIds.forEach((id) => fetchCiudades(id));
  }, [clientes, fetchCiudades]);

  const [search, setSearch] = useState("");
  const [filtSector, setFiltSector] = useState("");
  const [filtEstado, setFiltEstado] = useState("");
  // Filtro por proyecto (Alicia 2026-09-18): un cliente puede tener uno o varios proyectos
  // asociados (Proyecto.clienteId) -- filtra la lista de clientes a los que tienen el
  // proyecto elegido.
  const [filtProyecto, setFiltProyecto] = useState("");
  // Project Manager (2026-10-05): deja solo los clientes que tienen al menos un proyecto a cargo de esa persona.
  const [filtPm, setFiltPm] = useState("");
  const [nombresPm, setNombresPm] = useState<Record<string, string>>({});
  const [view, setView] = useState<"cards" | "table">("cards");
  // Columnas de la grilla de tarjetas calculadas para llenar el ancho
  // disponible sin franja vacía, con o sin el riel expandido (Alicia
  // 2026-09-08) -- ver use-grid-columns.ts.
  const { ref: cardsGridRef, columns: cardsGridColumns } = useGridColumns();
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Cliente | null>(null);
  const [pendingAdjuntos, setPendingAdjuntos] = useState<PendingAttachment[]>([]);
  // Cambios de otras personas: se actualiza al volver a la pestaña y cada minuto.
  useLiveRefresh(() => void refresh());
  const [detailId, setDetailId] = useState<string | null>(null);

  // Cambiar estado sin abrir el cliente (2026-12-17): uno desde su píldora, o varios seleccionados.
  const [seleccion, setSeleccion] = useState<Set<string>>(new Set());
  const [menuEstado, setMenuEstado] = useState<{ ids: string[]; ancla: HTMLElement | null } | null>(null);
  const barraRef = useRef<HTMLDivElement>(null);
  const guardarCliente = useCallback(
    (c: Cliente, cambios: Partial<ClienteInput>) => updateCliente(c.id, { ...sinMetadatos(c), ...cambios } as ClienteInput),
    [updateCliente],
  );
  const alTerminarCambio = useCallback((_: Cliente[], huboFallos: boolean) => {
    if (huboFallos) void refresh();
  }, [refresh]);
  const cambiar = useCambiosRapidos<Cliente, Partial<ClienteInput>>(guardarCliente, alTerminarCambio);
  function alternarSeleccion(id: string) {
    setSeleccion((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }
  function abrirAgregarContacto(c: Cliente) {
    setEditing(c);
    setFormOpen(true);
  }
  // Abrir un registro desde el buscador global (Ctrl+K): /ruta?open=ID.
  const searchParams = useSearchParams();
  useEffect(() => {
    const openId = searchParams.get("open");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- deep-link desde el buscador global que abre el panel de detalle
    if (openId) setDetailId(openId);
  }, [searchParams]);

  // Autoguardado de filtros (Alicia 2026-09-07): restaura lo que había
  // quedado filtrado/buscado la última vez en esta pantalla, en esta misma
  // sesión del navegador (ver src/hooks/use-filter-state.ts).
  useEffect(() => {
    const saved = readFilterState<{
      search: string;
      filtSector: string;
      filtEstado: string;
      filtProyecto: string;
      filtPm: string;
      view: "cards" | "table";
    }>("clientes");
    if (!saved) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restaura filtros guardados una sola vez al montar, no es un ciclo de sincronizacion
    if (saved.search !== undefined) setSearch(saved.search);
    if (saved.filtSector !== undefined) setFiltSector(saved.filtSector);
    if (saved.filtEstado !== undefined) setFiltEstado(saved.filtEstado);
    if (saved.filtProyecto !== undefined) setFiltProyecto(saved.filtProyecto);
    if (saved.filtPm !== undefined) setFiltPm(saved.filtPm);
    // Alicia 2026-09-08: NO restauramos `view` (Tarjetas/Tabla) desde la sesion
    // guardada. Esto era la causa real de "me aparece una tarjeta supergrande":
    // cada pantalla (Clientes/Proveedores/Proyectos) recordaba su propia vista
    // por separado en sessionStorage, asi que si en algun momento quedaba en
    // "Tabla" en una pantalla y en "Tarjetas" en otra, al entrar se veian
    // distintas entre si -- y las filas de la vista Tabla (una por fila, ancho
    // completo) se confundian con una tarjeta gigante rota. Los demas filtros
    // (busqueda, estado, etc.) SI se siguen restaurando; la vista simplemente
    // siempre arranca en "Tarjetas" para que las tres pantallas se vean iguales.
     
  }, []);

  useEffect(() => {
    writeFilterState("clientes", { search, filtSector, filtEstado, filtProyecto, filtPm, view });
  }, [search, filtSector, filtEstado, filtProyecto, filtPm, view]);

  useEffect(() => {
    function onGlobalSearch(event: Event) {
      setSearch((event as CustomEvent<string>).detail);
    }
    window.addEventListener("nexit:search", onGlobalSearch);
    return () => window.removeEventListener("nexit:search", onGlobalSearch);
  }, []);

  // Refleja en la barra superior lo que esta pantalla está filtrando de verdad (búsqueda restaurada
  // de la visita anterior, o borrada desde el chip de filtros), para que el campo y la lista no
  // muestren cosas distintas.
  useEffect(() => {
    window.dispatchEvent(new CustomEvent("nexit:search-value", { detail: search }));
  }, [search]);

  useEffect(() => {
    setToolbar({
      entidad: "clientes",
      searchPlaceholder: "Buscar cliente, contacto o ciudad…",
      puedeImportar: esAdmin,
      onExport: clientesApi.exportar,
      onImport: clientesApi.importar,
      onImported: refresh,
      addLabel: "Nuevo cliente",
      onAdd: () => {
        setEditing(null);
        setPendingAdjuntos([]);
        setFormOpen(true);
      },
      // Buscador más inteligente (Alicia 2026-09-18): sugerencias apenas se escribe, no solo
      // filtrar la lista de abajo -- el nombre que empieza igual que lo escrito manda primero.
      getSuggestions: (query) => {
        const q = query.toLowerCase();
        return clientes
          .map((c) => {
            const nombre = c.nombre?.toLowerCase() ?? "";
            const rank = nombre.startsWith(q) ? 0 : nombre.includes(q) ? 1 : [c.sector, c.ciudad, c.contacto].some((v) => v?.toLowerCase().includes(q)) ? 2 : -1;
            return { c, rank };
          })
          .filter((x) => x.rank >= 0)
          .sort((a, b) => a.rank - b.rank || a.c.nombre.localeCompare(b.c.nombre))
          .slice(0, 8)
          .map(({ c }): SearchSuggestion => ({
            id: c.id,
            label: c.nombre,
            sublabel: [c.sector, c.ciudad].filter(Boolean).join(" · ") || undefined,
          }));
      },
      onSelectSuggestion: (s) => setDetailId(s.id),
    });
    return clearToolbar;
  }, [clientes, clearToolbar, esAdmin, refresh, setToolbar]);

  const sectores = useMemo(
    () => [...new Set(clientes.map((c) => c.sector).filter((s): s is string => Boolean(s)))].sort(),
    [clientes],
  );

  // Clientes que tienen el proyecto elegido asociado (Proyecto.clienteId) -- un proyecto sin
  // clienteId no cuenta para ningún cliente.
  const clienteIdsPorProyecto = useMemo(() => {
    if (!filtProyecto) return null;
    return new Set(proyectos.filter((p) => p.id === filtProyecto && p.clienteId).map((p) => p.clienteId as string));
  }, [proyectos, filtProyecto]);

  // Nombres de quienes son Project Manager de algún proyecto. Admin/super_admin ven el directorio
  // completo; el resto solo la lista de equipo (miembros/directores) que cualquiera puede pedir.
  useEffect(() => {
    let vivo = true;
    const esAdmin = authUser?.rol === "admin" || authUser?.rol === "super_admin";
    (esAdmin ? usuariosApi.list() : usuariosApi.equipo())
      .then((us) => {
        if (vivo) setNombresPm(Object.fromEntries(us.map((u) => [u.id, `${u.nombre} ${u.apellido}`.trim()])));
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [authUser?.rol]);

  const opcionesPm = useMemo(() => {
    const ids = [...new Set(proyectos.map((p) => p.gerenteId).filter((id): id is string => Boolean(id)))];
    return ids
      .map((id) => ({ value: id, label: nombresPm[id] ?? "Project Manager" }))
      .sort((a, b) => a.label.localeCompare(b.label, "es"));
  }, [proyectos, nombresPm]);

  const clienteIdsPorPm = useMemo(() => {
    if (!filtPm) return null;
    return new Set(proyectos.filter((p) => p.gerenteId === filtPm && p.clienteId).map((p) => p.clienteId as string));
  }, [proyectos, filtPm]);

  const filtered = useMemo(() => {
    return clientes.filter((c) => {
      const matchesSearch = coincide(search, [
        c.nombre,
        c.sector,
        c.ciudad,
        paises.find((x) => x.id === c.paisId)?.nombre,
        c.contacto,
        ...c.telefonos.map((t) => t.telefono),
        ...c.emails.map((e) => e.email),
      ]);
      const matchesSector = !filtSector || c.sector === filtSector;
      const matchesEstado = !filtEstado || c.estado === filtEstado;
      const matchesProyecto = !clienteIdsPorProyecto || clienteIdsPorProyecto.has(c.id);
      const matchesPm = !clienteIdsPorPm || clienteIdsPorPm.has(c.id);
      return matchesSearch && matchesSector && matchesEstado && matchesProyecto && matchesPm;
    });
  }, [clientes, paises, search, filtSector, filtEstado, clienteIdsPorProyecto, clienteIdsPorPm]);

  // Vuelve a la página 1 cada vez que cambia el resultado filtrado -- si no, quedarse en la
  // página 3 con un filtro que deja solo 1 resultado mostraría una lista vacía sin explicación.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset intencional al cambiar de filtro/vista, no una sincronización derivable sin efecto
    setPage(1);
  }, [search, filtSector, filtEstado, filtProyecto, filtPm, view]);

  const per = perPage === 0 ? Math.max(filtered.length, 1) : perPage;
  const totalPages = Math.max(1, Math.ceil(filtered.length / per));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filtered.slice((currentPage - 1) * per, (currentPage - 1) * per + per);

  // Si la carga falló, las tarjetas dicen «—»: un 0 parecía que se habían borrado los datos.
  const sinDatos = Boolean(error) && clientes.length === 0;
  const stats = useMemo(() => {
    const total = clientes.length;
    const activos = clientes.filter((c) => c.estado === "Activo").length;
    const prospectos = clientes.filter((c) => c.estado === "Prospecto").length;
    // "Activo" = que no esté cerrado. Antes contaba cualquier proyecto (incluso Finalizado o Cancelado);
    // misma lista de estados terminales que usa el backend (EstadosProyectoTerminales.cs).
    const estadosCerrados = new Set(estadosProyecto.filter((e) => ESTADOS_PROYECTO_TERMINALES.has(e.nombre.trim().toLowerCase())).map((e) => e.id));
    const clienteIdsConProyecto = new Set(
      proyectos.filter((p) => p.clienteId && !(p.estadoId && estadosCerrados.has(p.estadoId))).map((p) => p.clienteId),
    );
    const conProyectoActivo = clientes.filter((c) => clienteIdsConProyecto.has(c.id)).length;
    return { total, activos, prospectos, conProyectoActivo };
  }, [clientes, proyectos, estadosProyecto]);

  const proyectoSeleccionado = filtProyecto ? proyectos.find((p) => p.id === filtProyecto) : undefined;

  const chips: FilterChip[] = [
    search && { key: "search", label: `“${search}”` },
    filtSector && { key: "sector", label: filtSector },
    filtEstado && { key: "estado", label: etiquetaEstadoCliente(filtEstado) },
    proyectoSeleccionado && { key: "proyecto", label: proyectoSeleccionado.nombre },
    filtPm && { key: "pm", label: `PM: ${nombresPm[filtPm] ?? "Project Manager"}` },
  ].filter(Boolean) as FilterChip[];

  function removeChip(key: string) {
    if (key === "search") setSearch("");
    if (key === "sector") setFiltSector("");
    if (key === "estado") setFiltEstado("");
    if (key === "proyecto") setFiltProyecto("");
    if (key === "pm") setFiltPm("");
  }

  function clearAll() {
    setSearch("");
    setFiltSector("");
    setFiltEstado("");
    setFiltProyecto("");
    setFiltPm("");
  }

  // Edición simultánea (ver lib/concurrency.ts): lo que la persona intentó guardar queda acá mientras decide.
  const [conflicto, setConflicto] = useState<ClienteInput | null>(null);
  const [resolviendoConflicto, setResolviendoConflicto] = useState(false);

  async function verCambiosConflicto() {
    const id = editing?.id;
    setConflicto(null);
    setFormOpen(false);
    setEditing(null);
    await refresh();
    if (id) setDetailId(id);
  }

  async function guardarIgualConflicto() {
    if (!editing || !conflicto) return;
    setResolviendoConflicto(true);
    try {
      const actual = await clientesApi.getById(editing.id);
      await updateCliente(editing.id, { ...conflicto, version: actual.version });
      pushToast("Cliente actualizado", "success");
      setConflicto(null);
      setFormOpen(false);
      setEditing(null);
      await refresh();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : "No se pudo guardar el cliente", "danger");
    } finally {
      setResolviendoConflicto(false);
    }
  }

  async function handleSave(input: ClienteInput) {
    try {
      if (editing) {
        await updateCliente(editing.id, { ...input, version: editing.version });
        pushToast("Cliente actualizado", "success");
        setFormOpen(false);
        setEditing(null);
      } else {
        const creado = await addCliente(input);
        // Sube/crea de verdad, uno por uno, los archivos y links que se hayan agregado
        // ANTES de guardar (Alicia 2026-09-10: "apenas abro el formulario, me tenía que haber
        // salido esto" -- ya no hay que esperar a que el cliente exista para empezar a
        // adjuntar). Se hace ANTES de pasar a modo edición para que, cuando EntityAttachments
        // cargue la lista real por primera vez, ya los encuentre ahí y no haya un parpadeo de
        // "sin archivos ni links aún".
        for (const p of pendingAdjuntos) {
          try {
            if (p.tipo === "link" && p.url) await clienteAdjuntosApi.crearLink(creado.id, { tipo: "link", nombre: p.nombre, url: p.url });
            else if (p.file) await clienteAdjuntosApi.subirArchivo(creado.id, p.file);
          } catch (err) {
            pushToast(err instanceof Error ? err.message : `No se pudo subir "${p.nombre}"`, "danger");
          }
        }
        setPendingAdjuntos([]);
        pushToast("Cliente agregado", "success");
        // Se queda abierto, ahora editando al cliente recién creado -- así la sección de
        // archivos/enlaces sigue usable (ahora en vivo) sin un paso extra de volver a abrirlo.
        setEditing(creado);
      }
    } catch (err) {
      // Otra persona guardó este registro mientras estaba abierto: se avisa en vez de pisarlo.
      if (editing && esConflictoDeEdicion(err)) {
        setConflicto(input);
        return;
      }
      const motivo = err instanceof Error ? err.message : "No se pudo guardar el cliente";
      pushToast(motivo, "danger");
      return motivo;
    }
  }

  // El "¿Eliminar a X?" ya lo confirma el diálogo propio de DeleteOrRequestButton --
  // esto solo se llama después de que un admin confirma ahí, así que no hace falta
  // (ni conviene) otro window.confirm nativo encima.
  async function handleDelete(id: string) {
    try {
      await removeCliente(id);
      setDetailId(null);
      setFormOpen(false);
      setEditing(null);
      pushToast("Cliente eliminado", "success");
    } catch (err) {
      // El backend no deja eliminar un cliente que tiene proyectos (se perderían sus vínculos): en vez
      // de solo mostrar el error, se ofrece la salida razonable, pausarlo (estado "Inactivo" en el back).
      if (err instanceof ApiError && err.statusCode === 409 && /proyecto/i.test(err.message)) {
        setNoEliminable({ id, mensaje: err.message });
        return;
      }
      pushToast(err instanceof Error ? err.message : "No se pudo eliminar el cliente", "danger");
    }
  }

  const [noEliminable, setNoEliminable] = useState<{ id: string; mensaje: string } | null>(null);
  const [marcandoInactivo, setMarcandoInactivo] = useState(false);

  async function marcarInactivo() {
    const cliente = noEliminable && clientes.find((c) => c.id === noEliminable.id);
    if (!cliente) return setNoEliminable(null);
    setMarcandoInactivo(true);
    try {
      const { id: _id, createdAt: _c, updatedAt: _u, ...datos } = cliente;
      void _id;
      void _c;
      void _u;
      await updateCliente(cliente.id, { ...datos, estado: "Inactivo" });
      pushToast(`“${cliente.nombre}” quedó como ${etiquetaEstadoCliente("Inactivo")}`, "success");
      setNoEliminable(null);
      setFormOpen(false);
      setEditing(null);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : `No se pudo marcar como ${etiquetaEstadoCliente("Inactivo")}`, "danger");
    } finally {
      setMarcandoInactivo(false);
    }
  }

  const detailCliente = detailId ? (clientes.find((c) => c.id === detailId) ?? null) : null;

  const paginationBar = (
    <Pagination
      total={filtered.length}
      page={currentPage}
      perPage={perPage}
      onPageChange={setPage}
      onPerPageChange={(n) => {
        setPerPage(n);
        setPage(1);
      }}
    />
  );

  return (
    <div>
      <div className="mb-1 font-mono text-[11px] uppercase tracking-widest text-text-3">Base de datos</div>
      <div className="flex flex-wrap items-start justify-between gap-x-4">
        <div>
          <h1 className={styles.h1}>Gestión de clientes</h1>
          <p className="mb-5 text-[13px] text-text-2">Cada cliente con sus contactos, proyectos asociados y facturación.</p>
        </div>
        <TabsShell className="mb-5">
          <TabButton active={view === "cards"} icon={LayoutGrid} onClick={() => setView("cards")}>
            Tarjetas
          </TabButton>
          <TabButton active={view === "table"} icon={Rows3} onClick={() => setView("table")}>
            Tabla
          </TabButton>
        </TabsShell>
      </div>

      <div className={`mb-5 ${styles.kpis}`}>
        <StatCard n={sinDatos ? "—" : stats.total} label="Total de clientes" />
        {/* Activos y Prospectos filtran la lista (2026-12-17); otro clic quita el filtro. */}
        <button type="button" onClick={() => setFiltEstado((v) => (v === "Activo" ? "" : "Activo"))} aria-pressed={filtEstado === "Activo"} aria-label={`${textos.clientes.filtrarActivos}: ${stats.activos}`} className={`block cursor-pointer rounded-[var(--radius-lg)] text-left outline-offset-2 ${filtEstado === "Activo" ? "ring-2 ring-text" : ""}`}>
          <StatCard n={sinDatos ? "—" : stats.activos} label="Activos" accent="#036B3C" />
        </button>
        <button type="button" onClick={() => setFiltEstado((v) => (v === "Prospecto" ? "" : "Prospecto"))} aria-pressed={filtEstado === "Prospecto"} aria-label={`${textos.clientes.filtrarProspectos}: ${stats.prospectos}`} className={`block cursor-pointer rounded-[var(--radius-lg)] text-left outline-offset-2 ${filtEstado === "Prospecto" ? "ring-2 ring-text" : ""}`}>
          <StatCard n={sinDatos ? "—" : stats.prospectos} label="Prospectos" accent="#7A4E00" />
        </button>
        <StatCard n={sinDatos ? "—" : stats.conProyectoActivo} label="Con proyecto activo" />
      </div>

      <div className={`mb-4 ${styles.filtersPanel}`}>
        <div className={styles.filterControls}>
          <Dropdown
            value={filtEstado}
            onChange={setFiltEstado}
            placeholder="Cualquier estado"
            options={CLIENTE_ESTADOS.map((e) => ({ value: e, label: etiquetaEstadoCliente(e) }))}
          />
          <Dropdown
            value={filtSector}
            onChange={setFiltSector}
            placeholder="Toda industria"
            options={sectores.map((s) => ({ value: s, label: s }))}
          />
          <Dropdown
            value={filtProyecto}
            onChange={setFiltProyecto}
            placeholder="Cualquier proyecto"
            options={proyectos.map((p) => ({ value: p.id, label: p.nombre }))}
          />
          <Dropdown value={filtPm} onChange={setFiltPm} placeholder="Cualquier Project Manager" options={opcionesPm} />
        </div>

        <ActiveFilters chips={chips} onRemove={removeChip} onClearAll={clearAll} variant="panel" />
      </div>

      {loading && clientes.length === 0 ? (
        <SkeletonCards columns={3} />
      ) : error ? (
        <EmptyState icon={AlertTriangle} title={error} tone="danger" action={{ label: "Reintentar", onClick: fetchAll }} />
      ) : filtered.length === 0 ? (
        <EmptyState icon={Building2} title="No se encontraron clientes con estos filtros." />
      ) : (
        <div className="flex flex-col gap-3">
          {/* Antes vivía debajo de las tarjetas/tabla -- Alicia pidió subirla arriba,
             junto a los filtros, porque abajo quedaba pegada a la izquierda con
             mucho espacio muerto al lado cuando había pocos resultados. */}
          <div className="border-b border-border pb-3">{paginationBar}</div>
          {view === "cards" ? (
            <div
              ref={cardsGridRef}
              className={styles.cardsGrid}
              // display/gap tambien en linea (no solo en dashboard.module.css): si el CSS de
              // esta ruta todavia no llego cuando se pinta el primer frame despues del login,
              // el contenedor no debe caer a bloque apilado de ancho completo mientras tanto
              // (ver el comentario 2026-09-18 en use-grid-columns.ts).
              style={{ display: "grid", gap: 12, gridTemplateColumns: `repeat(${cardsGridColumns}, minmax(0, 1fr))` }}
            >
              {pageRows.map((c) => (
                <ClienteCard
                  key={c.id}
                  cliente={c}
                  onOpen={() => setDetailId(c.id)}
                  onEdit={() => {
                    setEditing(c);
                    setFormOpen(true);
                  }}
                  seleccionado={seleccion.has(c.id)}
                  onSeleccionar={() => alternarSeleccion(c.id)}
                  onCambiarEstado={(ancla) => setMenuEstado({ ids: [c.id], ancla })}
                  onAgregarContacto={() => abrirAgregarContacto(c)}
                />
              ))}
            </div>
          ) : (
            <Table>
              <Thead>
                <Th className="w-10 !pr-0">
                  <CasillaSeleccion
                    marcada={pageRows.length > 0 && pageRows.every((c) => seleccion.has(c.id))}
                    onCambiar={() => setSeleccion((s) => (pageRows.every((c) => s.has(c.id)) ? new Set() : new Set(pageRows.map((c) => c.id))))}
                    etiqueta={textos.proyectos.seleccionarTodos}
                  />
                </Th>
                <Th>Cliente</Th>
                <Th>Industria</Th>
                <Th>Ubicación</Th>
                <Th>Estado</Th>
                <Th>Contacto</Th>
                <Th className="text-right">Acciones</Th>
              </Thead>
              <tbody>
                {pageRows.map((c) => {
                  const sc = statusColor(CLIENT_STATUS_COLORS, c.estado);
                  const paisNombre = paises.find((p) => p.id === c.paisId)?.nombre;
                  const regionNombre = regionesPorPais[c.paisId ?? ""]?.find((r) => r.id === c.regionId)?.nombre;
                  const ciudadNombre = ciudadesPorRegion[c.regionId ?? ""]?.find((x) => x.id === c.ciudadId)?.nombre;
                  const ubicacion = [ciudadNombre, regionNombre, paisNombre].filter(Boolean).join(" · ") || c.ciudad;
                  return (
                  <Tr key={c.id} onClick={() => setDetailId(c.id)} seleccionada={seleccion.has(c.id)}>
                    <Td className="w-10 !pr-0">
                      <CasillaSeleccion marcada={seleccion.has(c.id)} onCambiar={() => alternarSeleccion(c.id)} etiqueta={textos.proyectos.seleccionar(c.nombre)} />
                    </Td>
                    <Td>
                      <div className="flex items-center gap-2.5">
                        <Avatar nombre={c.nombre} size="sm" />
                        <span className="block max-w-[280px] truncate font-medium" title={c.nombre}>{c.nombre}</span>
                      </div>
                    </Td>
                    <Td className="text-text-2">{c.sector || "—"}</Td>
                    <Td className="text-text-2">{ubicacion || "—"}</Td>
                    <Td>
                      <BotonEstado etiqueta={etiquetaEstadoCliente(c.estado)} color={sc} onAbrir={(ancla) => setMenuEstado({ ids: [c.id], ancla })} />
                    </Td>
                    <Td className="text-text-2">
                      {c.contacto || (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            abrirAgregarContacto(c);
                          }}
                          aria-label={textos.clientes.agregarContactoA(c.nombre)}
                          className="inline-flex h-6 cursor-pointer items-center rounded-[var(--radius-md)] border border-dashed border-border-strong px-2 text-[12px] text-text-2 hover:border-text hover:text-text"
                        >
                          {textos.clientes.agregarContacto}
                        </button>
                      )}
                      {c.contacto && c.cargoContacto && <Tag className="ml-1.5">{c.cargoContacto}</Tag>}
                    </Td>
                    <Td>
                      <div className="flex justify-end gap-1.5">
                        <RowAction
                          label="Editar este cliente"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditing(c);
                            setFormOpen(true);
                          }}
                        >
                          <Pencil size={14} strokeWidth={1.8} />
                        </RowAction>
                        <DeleteOrRequestButton
                          compact
                          tipoEntidad="cliente"
                          entidadId={c.id}
                          nombre={c.nombre}
                          onDelete={() => handleDelete(c.id)}
                        />
                      </div>
                    </Td>
                  </Tr>
                  );
                })}
              </tbody>
            </Table>
          )}
        </div>
      )}

      <BarraSeleccion ref={barraRef} cuantos={seleccion.size} onQuitar={() => setSeleccion(new Set())}>
        <BotonBarra onClick={() => setMenuEstado({ ids: [...seleccion], ancla: barraRef.current })}>Estado</BotonBarra>
      </BarraSeleccion>
      <MenuRapido
        abierto={!!menuEstado}
        ancla={menuEstado?.ancla ?? null}
        titulo={textos.clientes.cambiarEstado(menuEstado?.ids.length ?? 1)}
        opciones={CLIENTE_ESTADOS.map((e) => ({
          value: e,
          label: etiquetaEstadoCliente(e),
          color: statusColor(CLIENT_STATUS_COLORS, e),
          actual: menuEstado?.ids.length === 1 && clientes.find((c) => c.id === menuEstado.ids[0])?.estado === e,
        }))}
        onCerrar={() => setMenuEstado(null)}
        onElegir={(estado) => {
          const objetivo = clientes.filter((c) => menuEstado?.ids.includes(c.id) && c.estado !== estado);
          if (objetivo.length === 0) return;
          const etiqueta = etiquetaEstadoCliente(estado);
          void cambiar(objetivo, () => ({ estado }), (n) => (n === 1 ? textos.clientes.estadoCambiado(objetivo[0].nombre, etiqueta) : textos.clientes.estadosCambiados(n, etiqueta)));
        }}
      />
      <ConfirmDialog
        open={!!noEliminable}
        title="Este cliente no se puede eliminar"
        confirmLabel={`Marcar como ${etiquetaEstadoCliente("Inactivo")}`}
        tone="neutral"
        loading={marcandoInactivo}
        onConfirm={() => void marcarInactivo()}
        onClose={() => setNoEliminable(null)}
      >
        {noEliminable?.mensaje}
      </ConfirmDialog>
      <ConflictoEdicionDialog
        open={!!conflicto}
        entidad="cliente"
        nombre={editing?.nombre}
        loading={resolviendoConflicto}
        onVerCambios={() => void verCambiosConflicto()}
        onGuardarIgual={() => void guardarIgualConflicto()}
        onClose={() => setConflicto(null)}
      />
      <ClienteFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
          setPendingAdjuntos([]);
        }}
        onSave={handleSave}
        onDelete={() => editing && handleDelete(editing.id)}
        editing={editing}
        pendingAdjuntos={pendingAdjuntos}
        onPendingAdjuntosChange={setPendingAdjuntos}
      />

      <ClienteDetail
        cliente={detailCliente}
        proyectos={proyectos}
        onClose={() => setDetailId(null)}
        onEdit={() => {
          // Antes se quedaban el detalle Y el formulario abiertos a la vez (dos
          // drawers montados, ver Drawer.tsx) -- Alicia pidió que "Editar" desde
          // el detalle lleve derecho al formulario, sin tener que cerrar el
          // detalle a mano primero. Cerrarlo aquí logra eso en un solo clic.
          setDetailId(null);
          setEditing(detailCliente);
          setFormOpen(true);
        }}
      />
    </div>
  );
}
