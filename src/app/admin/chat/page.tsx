import { ActivarNotificaciones, ChatEquipo } from "@/components/chat/ChatEquipo";
import { PageHead } from "@/components/panel/ui";
import { requireAdmin } from "@/lib/auth";

export const metadata = { title: "Chat con clientes" };

export default async function ChatAdmin({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const inicial = Number(sp.cliente) > 0 ? Math.trunc(Number(sp.cliente)) : null;
  return (
    <>
      <PageHead
        title="Chat con clientes"
        sub="Mensajes que los clientes escriben desde su cuenta. Se actualiza solo; las conversaciones que esperan respuesta aparecen resaltadas."
        actions={<ActivarNotificaciones />}
      />
      <ChatEquipo inicial={inicial} />
    </>
  );
}
