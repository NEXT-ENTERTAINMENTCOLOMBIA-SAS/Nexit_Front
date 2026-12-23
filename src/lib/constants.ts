import type { Rol } from "@/types/api";
import {
  FileArchive,
  FileAudio,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileVideo,
  type LucideIcon,
} from "lucide-react";


/**
 * Los `estado` reales (proveedor.estado, EstadoProyecto.nombre) son
 * `string` simples que vienen del backend -- catálogo dinámico en el caso de
 * proyecto, convención de texto libre en los otros dos -- no un union de TS
 * fijo como en la maqueta original. Por eso estos tres mapas quedan `Record<string, ...>`
 * con un color gris de respaldo (`statusColor`) para cualquier valor que no
 * esté explícitamente listado, en vez de forzar un enum que ya no es real.
 */
const FALLBACK_STATUS_COLOR = { bg: "var(--gray-light)", c: "var(--text-2)" };

export function statusColor(map: Record<string, { bg: string; c: string }>, key: string | undefined | null) {
  if (!key) return FALLBACK_STATUS_COLOR;
  return map[key] ?? FALLBACK_STATUS_COLOR;
}

export const PROVEEDOR_ESTADOS = ["Activo", "En evaluación", "Pausado", "Bloqueado"] as const;

export const PROVIDER_STATUS_COLORS: Record<string, { bg: string; c: string }> = {
  Activo: { bg: "var(--tono-verde-bg)", c: "var(--tono-verde)" },
  "En evaluación": { bg: "var(--tono-ambar-bg)", c: "var(--tono-ambar)" },
  Pausado: { bg: "var(--gray-light)", c: "var(--text-2)" },
  Bloqueado: { bg: "var(--red-light)", c: "var(--tono-rojo)" },
};

/** Valores que guarda el back. "Inactivo" se MUESTRA como «Pausado» (2026-12-17): ver
 *  etiquetaEstadoCliente en lib/textos.ts. Cuando Nexit_Back migre el dato, se cambia aquí y allá. */
export const CLIENTE_ESTADOS = ["Activo", "Prospecto", "Inactivo"] as const;

/** Valores literales de CLI_STATUS_COLORS del mockup aprobado (Claude Diseño). */
export const CLIENT_STATUS_COLORS: Record<string, { bg: string; c: string }> = {
  Activo: { bg: "var(--success-light)", c: "var(--success)" },
  Prospecto: { bg: "var(--amber-light)", c: "var(--amber)" },
  Inactivo: { bg: "var(--gray-light)", c: "var(--text-2)" },
};

export const PROJECT_STATUS_COLORS: Record<string, { bg: string; c: string }> = {
  "Planeación interna": { bg: "var(--gray-light)", c: "var(--text-2)" },
  Planeación: { bg: "var(--tono-morado-bg)", c: "var(--tono-morado)" },
  Confirmado: { bg: "var(--tono-azul-bg)", c: "var(--tono-azul)" },
  "En curso": { bg: "var(--tono-verde-bg)", c: "var(--tono-verde)" },
  Finalizado: { bg: "var(--gray-light)", c: "var(--text-2)" },
  Cancelado: { bg: "var(--red-light)", c: "var(--tono-rojo)" },
  "Ejecutado, pendiente facturar": { bg: "var(--tono-ambar-bg)", c: "var(--tono-ambar)" },
  Facturado: { bg: "var(--tono-verde-bg)", c: "var(--tono-verde)" },
};

/** Área de una entrada de la bitácora de seguimiento de un proyecto (Alicia 2026-09-18: "hazla
 * más útil, no la veo útil" -- un color por área ayuda a distinguir de un vistazo, sin leer
 * cada etiqueta, igual que ya hace el resto de los badges de estado de esta pantalla). Debe
 * calzar con AREAS_SEGUIMIENTO en ProjectDetail.tsx y `Areas` en ProyectoValidators.cs. */
export const AREA_SEGUIMIENTO_COLORS: Record<string, { bg: string; c: string }> = {
  General: { bg: "var(--gray-light)", c: "var(--text-2)" },
  Creativo: { bg: "var(--tono-morado-bg)", c: "var(--tono-morado)" },
  Comercial: { bg: "var(--tono-verde-bg)", c: "var(--tono-verde)" },
  Administrativo: { bg: "var(--tono-azul-bg)", c: "var(--tono-azul)" },
};

/**
 * Los 4 roles de negocio (Nexit_Back/docs/06), de mayor a menor privilegio. Una sola fuente para la
 * tabla de usuarios, el panel de perfil, el modal de invitar y el de editar -- antes cada uno tenía
 * su propia copia del mismo Record y podían desincronizarse.
 */
export const ROLES: Rol[] = ["super_admin", "admin", "manager", "miembro"];

/**
 * Los roles que se pueden ASIGNAR desde la aplicación (Alicia 2026-09-08: "para poder colocar super
 * admin como rol, jamás"). `super_admin` queda fuera a propósito: es una sola persona, la dueña del
 * sistema, y su cuenta se sembró directamente en la base. Que la interfaz nunca lo ofrezca evita el
 * accidente de crear un segundo dueño sin querer -- el backend además lo rechaza (ver los
 * validadores de invitación/registro y ActualizarUsuarioUseCase).
 *
 * `ROLES` (los cuatro) se sigue usando donde solo se LEE: el filtro de la tabla, las etiquetas y los
 * conteos -- ahí sí hay que poder ver al super admin.
 */
export const ROLES_ASIGNABLES: Rol[] = ["admin", "manager", "miembro"];

/** El rol "manager" (nombre técnico, sin tocar en la base de datos) se muestra como "Director" --
 * Alicia 2026-09-09: "no es manager, sino es como director o directivo". */
export const ROL_LABELS: Record<Rol, string> = {
  super_admin: "Super admin",
  admin: "Admin",
  manager: "Director",
  miembro: "Miembro",
};

/** Qué puede hacer cada rol, en una línea -- se muestra junto al selector para no tener que adivinar. */
export const ROL_DESCRIPCIONES: Record<Rol, string> = {
  super_admin: "Manda en todo: es el único que crea, edita y elimina usuarios.",
  admin: "Administra el sistema y decide las solicitudes de eliminación. No toca usuarios.",
  manager: "Director de sus proyectos: endosa la eliminación de los que tiene a cargo.",
  miembro: "Trabaja en el sistema; para eliminar algo tiene que solicitarlo.",
};

/** Colores por rol -- Alicia 2026-09-09 pidió admin en verde, director en morado y miembro en azul
 * (para distinguir roles de un vistazo al invitar a varias personas con roles distintos en un mismo
 * envío). Super admin se mueve a ámbar porque el morado que tenía antes pasa a ser de director. */
export const ROL_COLORS: Record<Rol, { bg: string; c: string }> = {
  super_admin: { bg: "var(--tono-ambar-bg)", c: "var(--tono-ambar)" },
  admin: { bg: "var(--tono-verde-bg)", c: "var(--tono-verde)" },
  manager: { bg: "var(--tono-morado-bg)", c: "var(--tono-morado)" },
  miembro: { bg: "var(--tono-azul-bg)", c: "var(--tono-azul)" },
};

/** Estado de la cuenta -- distinto de estar conectado ahora mismo (eso es presencia, HU-12). */
export const CUENTA_ACTIVA_COLOR = { bg: "var(--success-light)", c: "var(--success)" };
export const CUENTA_INACTIVA_COLOR = { bg: "var(--red-light)", c: "var(--tono-rojo)" };

/** Country badge colors (2-letter code chip), replacing flag emoji. */
export const COUNTRY_BADGE_COLORS: Record<string, { bg: string; c: string }> = {
  CO: { bg: "var(--tono-ambar-bg)", c: "var(--tono-ambar)" },
  MX: { bg: "var(--tono-azul-bg)", c: "var(--tono-azul)" },
  US: { bg: "var(--tono-verde-bg)", c: "var(--tono-verde)" },
  OTHER: { bg: "var(--gray-light)", c: "var(--text-2)" },
};

export const FILE_TYPE_ICONS: Record<string, LucideIcon> = {
  pdf: FileText,
  doc: FileText,
  docx: FileText,
  xls: FileSpreadsheet,
  xlsx: FileSpreadsheet,
  ppt: FileText,
  pptx: FileText,
  jpg: FileImage,
  jpeg: FileImage,
  png: FileImage,
  gif: FileImage,
  mp4: FileVideo,
  mov: FileVideo,
  mp3: FileAudio,
  zip: FileArchive,
  rar: FileArchive,
};

/** Estados de proyecto que significan "ya se cerró" (en minúsculas). Misma lista que
 *  Nexit_Back/src/Nexit.Core/Utils/EstadosProyectoTerminales.cs. */
export const ESTADOS_PROYECTO_TERMINALES = new Set(["finalizado", "cancelado", "no ejecutado", "facturado"]);
