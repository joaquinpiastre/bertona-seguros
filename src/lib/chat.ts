/** Chat de soporte: puente entre las rutas /api/chat (Vercel) y el backend (/chat/*), con la sesión del usuario. */
import { cabeceras } from "@/lib/api";

export type MensajeChat = { id: number; autor: "cliente" | "equipo"; autor_nombre: string | null; texto: string; creado: string; leido: boolean };

/** Reenvía el pedido al backend y devuelve su respuesta tal cual (JSON), sin guardar nada en caché. */
export async function pedirChat(ruta: string, init: { method?: "GET" | "POST"; body?: unknown } = {}): Promise<Response> {
  const base = process.env.API_URL?.replace(/\/$/, "");
  if (!base) return Response.json({ error: "Sin configurar" }, { status: 503 });
  try {
    const r = await fetch(`${base}/chat/${ruta}`, {
      method: init.method ?? "GET",
      headers: { ...(await cabeceras()), ...(init.body !== undefined ? { "content-type": "application/json" } : {}) },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
    });
    const j = await r.json().catch(() => ({ error: "Respuesta inválida" }));
    return Response.json(j, { status: r.status, headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "No se pudo conectar. Probá de nuevo." }, { status: 502 });
  }
}
