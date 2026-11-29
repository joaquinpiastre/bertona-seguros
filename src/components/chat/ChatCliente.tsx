"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icono } from "@/components/panel/Iconos";
import type { MensajeChat } from "@/lib/chat";
import { Conversacion, pedirJson, useCadaTanto } from "./Conversacion";

type Respuesta = { mensajes: MensajeChat[]; sinLeer: number; redirect?: string };

/** Conversación del cliente con el equipo. Se actualiza sola cada pocos segundos mientras está abierta. */
export function ChatCliente() {
  const [mensajes, setMensajes] = useState<MensajeChat[]>([]);
  const [cargando, setCargando] = useState(true);
  const [sinConexion, setSinConexion] = useState(false);
  const ultimo = useRef(0);

  const agregar = useCallback((nuevos: MensajeChat[]) => {
    if (!nuevos.length) return;
    setMensajes((prev) => {
      const ids = new Set(prev.map((m) => m.id));
      const todos = [...prev, ...nuevos.filter((m) => !ids.has(m.id))].sort((a, b) => a.id - b.id);
      ultimo.current = todos.at(-1)?.id ?? 0;
      return todos;
    });
  }, []);

  const traer = useCallback(async () => {
    const r = await pedirJson<Respuesta>(`/api/chat?leer=1&desde=${ultimo.current}`);
    if (r.status === 401) {
      window.location.href = "/ingresar";
      return;
    }
    setSinConexion(!r.ok);
    if (r.ok && r.data) agregar(r.data.mensajes);
    setCargando(false);
  }, [agregar]);

  useEffect(() => {
    void traer();
  }, [traer]);
  useCadaTanto(traer, 4000);

  return (
    <>
      {sinConexion && <p className="mb-2 border-l-4 border-amber-500 bg-amber-50 px-3 py-2 text-sm text-amber-900">Sin conexión por el momento. Reintentando…</p>}
      <Conversacion
        mensajes={mensajes}
        propio="cliente"
        cargando={cargando}
        placeholder="Escribí tu consulta…"
        vacio={
          <div className="mx-auto max-w-md py-8 text-center text-ink-soft">
            <p className="text-lg font-semibold text-brand-900">¡Hola! ¿En qué te ayudamos?</p>
            <p className="mt-1 text-sm">Escribinos tu consulta: te responde el equipo de Bertona Seguros por acá, en horario de oficina.</p>
          </div>
        }
        alEnviar={async (texto) => {
          const r = await pedirJson<{ ok?: boolean; error?: string; mensaje?: MensajeChat }>("/api/chat", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ texto }),
          });
          if (r.status === 401) {
            window.location.href = "/ingresar";
            return "Tu sesión venció.";
          }
          if (!r.ok || !r.data?.ok || !r.data.mensaje) return r.data?.error ?? "No se pudo enviar. Revisá la conexión y probá de nuevo.";
          agregar([r.data.mensaje]);
          return null;
        }}
      />
    </>
  );
}

/** Botón flotante "Hablar con el equipo" en todas las páginas de la cuenta, con la cantidad de respuestas sin leer. */
export function BotonChatCliente() {
  const path = usePathname();
  const [sinLeer, setSinLeer] = useState(0);
  const enChat = path.startsWith("/portal/chat");
  const contar = useCallback(async () => {
    const r = await pedirJson<Respuesta>("/api/chat?solo=contador");
    if (r.ok && r.data) setSinLeer(r.data.sinLeer);
  }, []);
  useEffect(() => {
    if (!enChat) void contar();
  }, [contar, enChat, path]);
  useCadaTanto(contar, 30000, !enChat);
  if (enChat) return null;
  return (
    <Link
      href="/portal/chat"
      className="fixed bottom-24 right-4 z-40 inline-flex min-h-14 items-center gap-2 rounded-full bg-brand-900 px-5 text-base font-bold text-white shadow-lift transition hover:bg-brand-700 md:bottom-6"
      aria-label={sinLeer ? `Hablar con el equipo: ${sinLeer} mensaje${sinLeer === 1 ? "" : "s"} nuevo${sinLeer === 1 ? "" : "s"}` : "Hablar con el equipo"}
    >
      <Icono n="chat" className="h-6 w-6" />
      <span className="hidden sm:inline">Hablar con el equipo</span>
      <span className="sm:hidden">Chat</span>
      {sinLeer > 0 && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-accent-500 px-1.5 text-sm font-bold text-brand-900">{sinLeer}</span>}
    </Link>
  );
}
