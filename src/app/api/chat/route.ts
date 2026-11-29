import { pedirChat } from "@/lib/chat";

/** Chat del cliente logueado: GET trae sus mensajes (desde=último id, leer=1, solo=contador); POST envía uno. */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const qs = new URLSearchParams();
  for (const k of ["desde", "leer", "solo"]) if (sp.get(k)) qs.set(k, sp.get(k)!);
  return pedirChat(`cliente?${qs}`);
}

export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as { texto?: unknown } | null;
  return pedirChat("cliente", { method: "POST", body: { texto: b?.texto ?? "" } });
}
