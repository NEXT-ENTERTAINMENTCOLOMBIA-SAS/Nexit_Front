/**
 * Textos de la interfaz en un solo lugar (guía de textos, 2026-12-17). Todo lo nuevo de las «vistas
 * rápidas» (Inicio, cambiar estado sin abrir, selección múltiple, atajos) toma su copy de aquí, para que
 * un mismo concepto se diga igual en toda la app. Las pantallas viejas se irán pasando poco a poco.
 */

/** Nombres de los estados del cliente tal como se muestran. El valor guardado en el back sigue siendo
 *  "Inactivo" hasta que Nexit_Back migre los datos; en pantalla ya se llama «Pausado». */
const ETIQUETAS_ESTADO_CLIENTE: Record<string, string> = { Inactivo: "Pausado" };

export function etiquetaEstadoCliente(valor: string | null | undefined): string {
  if (!valor) return "—";
  return ETIQUETAS_ESTADO_CLIENTE[valor] ?? valor;
}

export const textos = {
  comun: {
    deshacer: "Deshacer",
    sinAsignar: "Sin asignar",
    asignar: "Asignar",
    cerrar: "Cerrar",
    quitarSeleccion: "Quitar selección",
    cargando: "Cargando…",
    noSePudoGuardar: "No se pudo guardar el cambio",
    seleccionados: (n: number) => (n === 1 ? "1 seleccionado" : `${n} seleccionados`),
    cambioDeshecho: "Cambio deshecho",
    conflicto: (nombre: string) => `Otra persona acaba de cambiar «${nombre}». Se actualizó la lista; vuelve a intentarlo si hace falta.`,
  },
  atajos: {
    activados: "Atajos de una tecla: activados",
    desactivados: "Atajos de una tecla: desactivados",
    ayuda: "Teclas como S, P o M actúan sin Ctrl. Desactívalas si usas dictado por voz o te estorban.",
  },
  nav: {
    inicio: "Inicio",
  },
  inicio: {
    eyebrow: (fecha: string) => `Hoy · ${fecha}`,
    saludo: (hora: number) => (hora < 12 ? "Buenos días" : hora < 19 ? "Buenas tardes" : "Buenas noches"),
    alcanceMios: "Mis proyectos",
    alcanceEquipo: "Todo el equipo",
    alcanceAyuda: "Cambia todo el Inicio: indicadores, pendientes y eventos.",
    kpiSemana: "Eventos esta semana",
    kpiSinProveedor: "Sin proveedor",
    kpiSinPm: "Sin Project Manager",
    kpiFacturadoSinPago: "Facturado sin pago",
    kpiProximo: (fecha: string) => `Próximo: ${fecha}`,
    kpiNinguno: "Ninguno esta semana",
    kpiProyectos: (n: number) => (n === 1 ? "1 proyecto" : `${n} proyectos`),
    kpiSinValor: "Proyectos sin valor registrado",
    kpiVerLista: (que: string) => `Ver en Proyectos: ${que}`,
    paraResolver: "Pendientes",
    paraResolverAyuda: "Muévete con ↑ ↓ y pulsa Enter.",
    paraResolverVacio: "Todo al día. Nada pendiente en estos proyectos.",
    sinProveedor: (p: string) => `${p} no tiene proveedor`,
    sinPm: (p: string) => `${p} no tiene Project Manager`,
    sinFecha: (p: string) => `${p} no tiene fecha de evento`,
    facturadoSinPago: (p: string) => `${p} está facturado y sin pago`,
    solicitud: (n: string) => `Solicitud para eliminar «${n}»`,
    solicitudDetalle: "Espera tu decisión",
    eventoEl: (f: string) => `evento el ${f}`,
    sinFechaEvento: "sin fecha de evento",
    accionAsignar: "Asignar",
    accionPonerFecha: "Poner fecha",
    accionRegistrarPago: "Registrar pago",
    accionVer: "Ver",
    accionAbrir: "Abrir",
    pagoRegistrado: (p: string) => `Pago registrado en «${p}»`,
    proveedorAsignado: (prov: string, p: string) => `${prov} quedó en «${p}»`,
    pmAsignado: (pm: string, p: string) => `${pm} es Project Manager de «${p}»`,
    proximosEventos: "Próximos eventos",
    proximosVacio: "No hay eventos con fecha próxima.",
    verTodos: "Ver todos",
    faltaProveedor: "Falta proveedor",
    faltaPm: "Falta PM",
    listo: "Listo",
  },
  proyectos: {
    columnaPm: "Project Manager",
    cambiarEstado: (n: number) => (n === 1 ? "Cambiar estado de 1 proyecto" : `Cambiar estado de ${n} proyectos`),
    asignarPm: (n: number) => (n === 1 ? "Asignar Project Manager" : `Asignar Project Manager a ${n} proyectos`),
    agregarProveedor: (n: number) => (n === 1 ? "Agregar proveedor" : `Agregar proveedor a ${n} proyectos`),
    moverA: "Mover a…",
    moverAProyecto: (p: string) => `Mover «${p}» a otro estado`,
    estadoCambiado: (p: string, e: string) => `«${p}» pasó a ${e}`,
    estadosCambiados: (n: number, e: string) => `${n} proyectos pasaron a ${e}`,
    pmCambiado: (n: number, pm: string) => (n === 1 ? `${pm} quedó como Project Manager` : `${pm} quedó como Project Manager de ${n} proyectos`),
    proveedorAgregado: (n: number, prov: string) => (n === 1 ? `${prov} quedó en el proyecto` : `${prov} quedó en ${n} proyectos`),
    soloAdminPm: "Solo un administrador puede asignar el Project Manager.",
    seleccionar: (p: string) => `Seleccionar «${p}»`,
    seleccionarTodos: "Seleccionar todos los de esta página",
    ayudaTabla: "Flechas arriba y abajo para moverse · Enter abrir · S estado · P Project Manager · V proveedor · X seleccionar",
    ayudaTablero: "Tab para ir a una tarjeta · M o ⋯ para moverla de estado",
    calificarProveedores: "Califica con estrellas el trabajo de cada proveedor en este proyecto. Su puntuación es el promedio de todos los proyectos.",
    calificacionDe: (prov: string) => `Calificación de «${prov}» en este proyecto`,
    calificarProveedorCon: (prov: string, n: number) => `Calificar «${prov}» con ${n} de 5 en este proyecto`,
    proveedorCalificado: (prov: string, n: number | null) => (n ? `«${prov}» quedó con ${n} de 5 en este proyecto` : `«${prov}» quedó sin calificación en este proyecto`),
    ejecutivo: (n: string) => `Ejecutivo: ${n}`,
  },
  clientes: {
    cambiarEstado: (n: number) => (n === 1 ? "Cambiar estado" : `Cambiar estado de ${n} clientes`),
    estadoCambiado: (c: string, e: string) => `«${c}» quedó como ${e}`,
    estadosCambiados: (n: number, e: string) => `${n} clientes quedaron como ${e}`,
    agregarContacto: "+ Contacto",
    agregarContactoA: (c: string) => `Agregar contacto a «${c}»`,
    filtrarActivos: "Ver solo los clientes activos",
    filtrarProspectos: "Ver solo los prospectos",
  },
  proveedores: {
    cambiarEstado: (n: number) => (n === 1 ? "Cambiar estado" : `Cambiar estado de ${n} proveedores`),
    estadoCambiado: (p: string, e: string) => `«${p}» quedó como ${e}`,
    estadosCambiados: (n: number, e: string) => `${n} proveedores quedaron como ${e}`,
    categoria: "Categoría",
    cambiarCategoria: (n: number) => (n === 1 ? "Cambiar categoría" : `Cambiar categoría de ${n} proveedores`),
    categoriaCambiada: (n: number, p: string, c: string) => (n === 1 ? `«${p}» pasó a ${c}` : `${n} proveedores pasaron a ${c}`),
    agregarContacto: "+ Contacto",
    calificar: (p: string) => `Calificación de «${p}»`,
    calificarCon: (p: string, n: number) => `Calificar «${p}» con ${n} de 5`,
    calificado: (p: string, n: number | null) => (n ? `«${p}» quedó con ${n} de 5 estrellas` : `«${p}» quedó sin calificación`),
    enProyectos: (n: number) => (n === 1 ? "1 proyecto" : `${n} proyectos`),
    puntuacionCalculada: (n: number) => `Promedio de lo calificado en ${n === 1 ? "1 proyecto" : `${n} proyectos`}. Se califica desde cada proyecto.`,
    agregarContactoA: (p: string) => `Agregar contacto a «${p}»`,
    filtrarActivos: "Ver solo los proveedores activos",
  },
  estado: {
    cambiar: (actual: string) => `Estado: ${actual}. Cambiar`,
  },
} as const;
