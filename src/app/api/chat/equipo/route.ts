import { pedirChat } from "@/lib/chat";

const OPERACIONES = new Set(["bandeja", "conversacion", "nuevos", "buscar"]);

/** Chat del equipo (solo administradores; lo valida el backend): bandeja, conversación, avisos de mensajes nuevos y búsqueda. */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const op = sp.get("op") ?? "";
  if (!OPERACIONES.has(op)) return Response.json({ error: "Operación inválida" }, { status: 400 });
  const qs = new URLSearchParams();
  for (const k of ["cliente", "desde", "q"]) if (sp.get(k)) qs.set(k, sp.get(k)!);
  return pedirChat(`admin/${op}?${qs}`);
}

export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as { cliente_id?: unknown; texto?: unknown } | null;
  return pedirChat("admin/responder", { method: "POST", body: { cliente_id: b?.cliente_id ?? 0, texto: b?.texto ?? "" } });
}
