"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/auth-store";
import { destinoAlEntrar } from "@/lib/last-section";

export default function RootPage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const hydrated = useAuthStore((s) => s.hydrated);

  useEffect(() => {
    if (!hydrated) return;
    // Inicio es el home (2026-12-17). Antes volvía a la última
    // sección visitada (o Clientes, si es la primera vez). Ver
    // src/lib/last-section.ts.
    router.replace(user ? destinoAlEntrar() : "/login");
  }, [hydrated, user, router]);

  return null;
}
