import { ChatCliente } from "@/components/chat/ChatCliente";
import { EMPRESA } from "@/config/empresa";
import { portalUsuario } from "@/lib/auth";

export const metadata = { title: "Hablar con el equipo" };

export default async function ChatPortal() {
  await portalUsuario();
  return (
    <>
      <h1 className="text-2xl text-brand-900 sm:text-3xl">Hablar con el equipo</h1>
      <p className="mb-4 mt-1 text-sm text-ink-soft">
        Escribinos tu consulta y te respondemos por acá. Si es urgente (por ejemplo un siniestro), llamanos al{" "}
        <a href={`tel:${EMPRESA.telefonoTel}`} className="font-semibold text-brand-700 underline">{EMPRESA.telefonoVisible}</a>.
      </p>
      <ChatCliente />
    </>
  );
}
