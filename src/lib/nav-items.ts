import { Building2, CalendarCheck2, House, Settings, Truck, UserRoundCog, Users, type LucideIcon } from "lucide-react";

/**
 * Navegación del dashboard -- una sola fuente de verdad compartida por el
 * riel de escritorio (layout.tsx) y la barra/hoja "Más" de móvil
 * (MobileNav.tsx), para no repetir el mismo arreglo en dos archivos.
 * Orden y set de iconos confirmados 1:1 contra el HTML aprobado.
 */
export type NavItem = { href: string; label: string; icon: LucideIcon; soloAdmin?: boolean };

export const NAV: NavItem[] = [
  // 2026-12-17: «Inicio» primero (aprobado por Alicia y su equipo): lo pendiente de hoy al entrar.
  { href: "/inicio", label: "Inicio", icon: House },
  { href: "/clientes", label: "Clientes", icon: Building2 },
  { href: "/proyectos", label: "Proyectos", icon: CalendarCheck2 },
  { href: "/proveedores", label: "Proveedores", icon: Truck },
  // 2026-10-05: reemplaza a "Informes" -- ya no se guardan capturas ni se exporta a Excel; interesa ver
  // cuántos proyectos, personas, clientes y proveedores tiene cada Project Manager.
  { href: "/project-managers", label: "Project Managers", icon: UserRoundCog },
  { href: "/usuarios", label: "Usuarios", icon: Users, soloAdmin: true },
  // 2026-09-09: Alicia pidió que quede "abajo de usuarios" -- va al final a propósito. Desde
  // 2026-12-22 Usuarios y Configuración solo salen en el menú de admin/super_admin; las páginas además
  // bloquean a quien entre por la dirección.
  { href: "/configuracion", label: "Configuración", icon: Settings, soloAdmin: true },
];

/** Los primeros 4 items van en la barra inferior de móvil (Inicio, Clientes, Proyectos, Proveedores);
 *  el resto (Project Managers, Usuarios, Configuración) se ve solo en la hoja "Más". Antes eran 3: al
 *  sumar Inicio se subió a 4 para que Proveedores no quedara escondido en "Más". */
export const MOBILE_NAV_PRIMARY = NAV.slice(0, 4);
export const MOBILE_NAV_MORE = NAV.slice(4);

/** Quita del menú las secciones que ese rol no puede abrir (solo interfaz: el permiso real es del back). */
export function navPara(items: NavItem[], rol: string | undefined): NavItem[] {
  const esAdmin = rol === "admin" || rol === "super_admin";
  return items.filter((i) => esAdmin || !i.soloAdmin);
}
