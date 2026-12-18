import { apiClient } from "@/lib/api-client";
import type { Cliente, ClienteInput, ClientePrioridad, ImportarResultado } from "@/types/api";

/**
 * El back está pasando el estado «Inactivo» a «Pausado». Mientras tanto la app usa «Inactivo» por dentro
 * (en pantalla siempre se lee «Pausado», ver lib/textos.ts) y acepta cualquiera de los dos al leer, así
 * funciona igual con el back anterior y con el nuevo, se publiquen en el orden que sea.
 */
const normalizar = (c: Cliente): Cliente => (c.estado === "Pausado" ? { ...c, estado: "Inactivo" } : c);

/**
 * Conecta contra ClientesController real (Nexit_Back). GET/POST no requieren
 * rol especial (cualquier autenticado); DELETE requiere admin/super_admin
 * (el backend lo rechaza con 403 si no -- no se replica esa regla acá).
 */
export const clientesApi = {
  list: () => apiClient.get<Cliente[]>("/api/clientes").then((cs) => cs.map(normalizar)),
  getById: (id: string) => apiClient.get<Cliente>(`/api/clientes/${id}`).then(normalizar),
  /** "A qué cliente prestarle atención" (docs/21, docs/24) -- puntuado, con las razones de cada puntaje. */
  prioridad: () => apiClient.get<ClientePrioridad[]>("/api/clientes/prioridad"),
  create: (input: ClienteInput) => apiClient.post<Cliente>("/api/clientes", input).then(normalizar),
  update: (id: string, input: ClienteInput) => apiClient.put<Cliente>(`/api/clientes/${id}`, { ...input, id }).then(normalizar),
  remove: (id: string) => apiClient.delete<void>(`/api/clientes/${id}`),
  /** Descarga todos los clientes como .xlsx (docs/31) -- úsalo con downloadBlob() de src/lib/download-file.ts. El mismo formato sirve como plantilla para importar. */
  exportar: () => apiClient.getFile("/api/clientes/exportar", "clientes.xlsx"),
  /** Carga masiva desde .xlsx (docs/31, requiere admin/super_admin) -- una fila inválida no detiene el resto, queda reportada en `errores`. */
  importar: (archivo: File) => {
    const form = new FormData();
    form.append("archivo", archivo);
    return apiClient.postForm<ImportarResultado>("/api/clientes/importar", form);
  },
};
