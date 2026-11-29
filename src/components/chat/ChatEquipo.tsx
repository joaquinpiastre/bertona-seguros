"use client";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { PORTAL_URL } from "@/config/empresa";
import type { MensajeChat } from "@/lib/chat";
import { waCliente } from "@/lib/format";
import { Conversacion, horaChat, pedirJson, useCadaTanto } from "./Conversacion";

type Conv = { cliente_id: number; nombre: string; texto: string; autor: "cliente" | "equipo"; creado: string; sin_leer: number };
type Cliente = { id: number; nombre: string; documento: string | null; telefono: string | null; puede_ingresar: boolean };
const URL_EQUIPO = "/api/chat/equipo";

/** Bandeja del equipo: conversaciones a la izquierda (las que esperan respuesta resaltadas) y la conversación elegida a la derecha. */
export function ChatEquipo({ inicial }: { inicial: number | null }) {
  const [convs, setConvs] = useState<Conv[] | null>(null);
  const [elegido, setElegido] = useState<number | null>(inicial);
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [mensajes, setMensajes] = useState<MensajeChat[]>([]);
  const [cargando, setCargando] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [encontrados, setEncontrados] = useState<{ id: number; nombre: string; documento: string | null }[]>([]);
  const ultimo = useRef(0);
  const elegidoRef = useRef(elegido);
  elegidoRef.current = elegido;

  const traerBandeja = useCallback(async () => {
    const r = await pedirJson<{ conversaciones: Conv[] }>(`${URL_EQUIPO}?op=bandeja`);
    if (r.status === 401) window.location.href = "/ingresar";
    if (r.ok && r.data) setConvs(r.data.conversaciones);
  }, []);

  const traerConversacion = useCallback(async (id: number, reiniciar = false) => {
    if (reiniciar) {
      ultimo.current = 0;
      setMensajes([]);
      setCargando(true);
    }
    const r = await pedirJson<{ cliente: Cliente | null; mensajes: MensajeChat[] }>(`${URL_EQUIPO}?op=conversacion&cliente=${id}&desde=${ultimo.current}`);
    if (elegidoRef.current !== id) return; // se cambió de conversación mientras cargaba
    setCargando(false);
    if (!r.ok || !r.data) return;
    setCliente(r.data.cliente);
    const nuevos = r.data.mensajes;
    if (nuevos.length) {
      setMensajes((prev) => {
        const ids = new Set(prev.map((m) => m.id));
        const todos = [...prev, ...nuevos.filter((m) => !ids.has(m.id))].sort((a, b) => a.id - b.id);
        ultimo.current = todos.at(-1)?.id ?? 0;
        return todos;
      });
    }
  }, []);

  useEffect(() => {
    void traerBandeja();
  }, [traerBandeja]);
  useEffect(() => {
    if (elegido) void traerConversacion(elegido, true);
  }, [elegido, traerConversacion]);
  useCadaTanto(traerBandeja, 6000);
  useCadaTanto(() => elegido && traerConversacion(elegido), 3000, !!elegido);

  // Buscar un cliente para escribirle aunque nunca haya escrito.
  useEffect(() => {
    const b = busqueda.trim();
    if (b.length < 2) {
      setEncontrados([]);
      return;
    }
    const t = setTimeout(async () => {
      const r = await pedirJson<{ clientes: { id: number; nombre: string; documento: string | null }[] }>(`${URL_EQUIPO}?op=buscar&q=${encodeURIComponent(b)}`);
      if (r.ok && r.data) setEncontrados(r.data.clientes);
    }, 300);
    return () => clearTimeout(t);
  }, [busqueda]);

  const abrir = (id: number) => {
    setElegido(id);
    setBusqueda("");
    window.history.replaceState(null, "", `/admin/chat?cliente=${id}`);
  };

  const esperando = (convs ?? []).filter((c) => c.sin_leer > 0).length;
  const aviso = cliente ? waCliente(cliente.telefono, `Hola ${cliente.nombre.split(" ")[0]}, te respondimos en el chat de tu cuenta de Bertona Seguros. Entrá con tu DNI y contraseña en ${PORTAL_URL} y tocá «Hablar con el equipo».`) : "";

  return (
    <div className="grid gap-4 lg:grid-cols-[20rem_1fr]">
      <aside className={`border border-line bg-white ${elegido ? "hidden lg:block" : ""}`}>
        <div className="border-b border-line p-3">
          <label className="text-xs font-semibold text-ink-soft">
            Escribirle a un cliente
            <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Nombre, DNI o teléfono" className="mt-1 w-full border border-line px-3 py-2 text-sm" />
          </label>
          {encontrados.length > 0 && (
            <ul className="mt-2 max-h-56 divide-y divide-line overflow-y-auto border border-line">
              {encontrados.map((c) => (
                <li key={c.id}>
                  <button type="button" onClick={() => abrir(c.id)} className="block w-full px-3 py-2 text-left text-sm hover:bg-brand-50">
                    <strong className="text-brand-900">{c.nombre}</strong>{c.documento ? <span className="text-ink-soft"> · {c.documento}</span> : null}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <p className="border-b border-line px-3 py-2 text-xs font-semibold uppercase tracking-wider text-ink-soft">
          Conversaciones{esperando ? ` · ${esperando} esperando respuesta` : ""}
        </p>
        {convs === null ? <p className="p-4 text-sm text-ink-soft">Cargando…</p> : convs.length === 0 ? (
          <p className="p-4 text-sm text-ink-soft">Todavía no hay mensajes de clientes.</p>
        ) : (
          <ul className="max-h-[65vh] divide-y divide-line overflow-y-auto">
            {convs.map((c) => (
              <li key={c.cliente_id}>
                <button type="button" onClick={() => abrir(c.cliente_id)}
                  className={`block w-full px-3 py-3 text-left ${c.cliente_id === elegido ? "bg-brand-50" : c.sin_leer ? "bg-amber-50" : "hover:bg-soft"}`}>
                  <span className="flex items-center justify-between gap-2">
                    <strong className="truncate text-sm text-brand-900">{c.nombre}</strong>
                    {c.sin_leer > 0 && <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-accent-500 px-1 text-xs font-bold text-brand-900">{c.sin_leer}</span>}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-ink-soft">{c.autor === "equipo" ? "Vos: " : ""}{c.texto}</span>
                  <span className="block text-[11px] text-ink-soft">{horaChat(c.creado)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>

      <section className={elegido ? "" : "hidden lg:block"}>
        {!elegido ? (
          <div className="grid h-full min-h-64 place-items-center border border-dashed border-line bg-white p-6 text-center text-ink-soft">
            Elegí una conversación de la izquierda o buscá un cliente para escribirle.
          </div>
        ) : (
          <>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div>
                <button type="button" onClick={() => { setElegido(null); window.history.replaceState(null, "", "/admin/chat"); }} className="mr-2 text-sm font-semibold text-brand-700 underline lg:hidden">← Volver</button>
                <a href={`/admin/clientes/${elegido}`} className="font-display text-xl font-semibold text-brand-900 hover:underline">{cliente?.nombre ?? "…"}</a>
                {cliente?.documento && <span className="ml-2 text-sm text-ink-soft">DNI {cliente.documento}</span>}
              </div>
              {aviso && (
                <a href={aviso} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center bg-[#1fa855] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#188a45]">
                  Avisarle por WhatsApp que le respondiste
                </a>
              )}
            </div>
            {cliente && !cliente.puede_ingresar && (
              <p className="mb-2 border-l-4 border-amber-500 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                Este cliente todavía no tiene contraseña para entrar a su cuenta: no va a ver tus mensajes hasta que se la den (ficha del cliente).
              </p>
            )}
            <Conversacion
              mensajes={mensajes}
              propio="equipo"
              cargando={cargando}
              placeholder="Escribí tu respuesta…"
              vacio={<p className="py-10 text-center text-sm text-ink-soft">Todavía no hay mensajes con este cliente. Lo que escribas lo va a ver en su cuenta.</p>}
              alEnviar={async (texto) => {
                const id = elegido;
                const r = await pedirJson<{ ok?: boolean; error?: string; mensaje?: MensajeChat }>(URL_EQUIPO, {
                  method: "POST",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify({ cliente_id: id, texto }),
                });
                if (!r.ok || !r.data?.ok || !r.data.mensaje) return r.data?.error ?? "No se pudo enviar. Probá de nuevo.";
                await traerConversacion(id);
                void traerBandeja();
                return null;
              }}
            />
          </>
        )}
      </section>
    </div>
  );
}

/**
 * Aviso de mensajes nuevos en todo el panel: cartel abajo a la derecha, sonido, número en la pestaña y, si se habilitó,
 * notificación de la compu. Revisa cada 15 segundos.
 */
export function AvisoChatEquipo() {
  const [estado, setEstado] = useState<{ conversaciones: number; ultimo: { cliente_id: number; nombre: string; texto: string } | null }>({ conversaciones: 0, ultimo: null });
  const [nuevo, setNuevo] = useState(false);
  const ultimoId = useRef<number | null>(null);
  const path = usePathname();

  const revisar = useCallback(async () => {
    const r = await pedirJson<{ conversaciones: number; ultimoId: number; ultimo: { cliente_id: number; nombre: string; texto: string } | null }>(`${URL_EQUIPO}?op=nuevos`);
    if (!r.ok || !r.data) return;
    const d = r.data;
    setEstado({ conversaciones: d.conversaciones, ultimo: d.ultimo });
    const enChat = window.location.pathname.startsWith("/admin/chat");
    if (ultimoId.current !== null && d.ultimoId > ultimoId.current && d.ultimo && !enChat) {
      setNuevo(true);
      sonar();
      try {
        if ("Notification" in window && Notification.permission === "granted") {
          const n = new Notification(`Mensaje de ${d.ultimo.nombre}`, { body: d.ultimo.texto.slice(0, 140), tag: "bertona-chat" });
          n.onclick = () => {
            window.focus();
            window.location.href = `/admin/chat?cliente=${d.ultimo!.cliente_id}`;
          };
        }
      } catch {}
    }
    ultimoId.current = Math.max(ultimoId.current ?? 0, d.ultimoId);
  }, []);

  useEffect(() => {
    void revisar();
    // Sigue revisando aunque la pestaña esté en segundo plano (el navegador lo hace más lento, pero avisa igual).
    const id = setInterval(revisar, 15000);
    return () => clearInterval(id);
  }, [revisar]);

  // Número de conversaciones pendientes en el título de la pestaña.
  useEffect(() => {
    const base = document.title.replace(/^\(\d+\) /, "");
    document.title = estado.conversaciones ? `(${estado.conversaciones}) ${base}` : base;
  }, [estado.conversaciones]);

  if (!estado.conversaciones || path.startsWith("/admin/chat")) return null;
  const u = estado.ultimo;
  return (
    <a
      href={u ? `/admin/chat?cliente=${u.cliente_id}` : "/admin/chat"}
      role="status"
      className={`fixed bottom-24 right-4 z-50 block max-w-xs border-l-4 border-accent-500 bg-brand-900 px-4 py-3 text-white shadow-lift transition hover:bg-brand-700 lg:bottom-6 ${nuevo ? "animate-pulse" : ""}`}
      onClick={() => setNuevo(false)}
    >
      <span className="block text-sm font-bold">
        💬 {estado.conversaciones === 1 ? "1 cliente espera respuesta" : `${estado.conversaciones} clientes esperan respuesta`}
      </span>
      {u && <span className="mt-0.5 block truncate text-xs text-brand-100">{u.nombre}: {u.texto}</span>}
      <span className="mt-1 block text-xs font-semibold text-accent-300 underline">Responder</span>
    </a>
  );
}

/** Pitido corto (sin archivos de sonido). Si el navegador no deja reproducir todavía, no pasa nada. */
function sonar() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.12, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.35);
    setTimeout(() => void ctx.close(), 600);
  } catch {}
}

/** Botón para que la compu de la oficina muestre notificaciones de mensajes nuevos aunque el panel esté en otra pestaña. */
export function ActivarNotificaciones() {
  const [permiso, setPermiso] = useState<string>("default");
  useEffect(() => {
    if ("Notification" in window) setPermiso(Notification.permission);
    else setPermiso("no");
  }, []);
  if (permiso === "granted") return <span className="text-sm text-emerald-700">✓ Notificaciones activadas en esta compu</span>;
  if (permiso === "no" || permiso === "denied")
    return <span className="text-sm text-ink-soft">{permiso === "denied" ? "Las notificaciones están bloqueadas en este navegador (se habilitan desde el candado de la barra de direcciones)." : ""}</span>;
  return (
    <button type="button" onClick={async () => setPermiso(await Notification.requestPermission())} className="inline-flex min-h-10 items-center border border-line bg-white px-3.5 py-2 text-sm font-semibold text-brand-800 hover:border-brand-500">
      Activar notificaciones en esta compu
    </button>
  );
}
