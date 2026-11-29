"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { MensajeChat } from "@/lib/chat";

const fmt = new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
export const horaChat = (iso: string) => {
  try {
    return fmt.format(new Date(iso));
  } catch {
    return "";
  }
};

/**
 * Lista de mensajes + cuadro para escribir. `propio` indica qué lado es "yo" (mis mensajes van a la derecha).
 * `alEnviar` devuelve un texto de error o null si salió bien.
 */
export function Conversacion({
  mensajes, propio, alEnviar, cargando, vacio, placeholder, alto = "h-[60vh]",
}: {
  mensajes: MensajeChat[];
  propio: "cliente" | "equipo";
  alEnviar: (texto: string) => Promise<string | null>;
  cargando?: boolean;
  vacio?: React.ReactNode;
  placeholder?: string;
  alto?: string;
}) {
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const lista = useRef<HTMLDivElement>(null);
  const abajo = useRef(true);

  // Se mantiene pegado abajo mientras la persona no haya subido a leer mensajes viejos.
  useLayoutEffect(() => {
    const el = lista.current;
    if (el && abajo.current) el.scrollTop = el.scrollHeight;
  }, [mensajes.length]);
  useEffect(() => {
    const el = lista.current;
    if (!el) return;
    const f = () => (abajo.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80);
    el.addEventListener("scroll", f, { passive: true });
    return () => el.removeEventListener("scroll", f);
  }, []);

  async function enviar() {
    const t = texto.trim();
    if (!t || enviando) return;
    setEnviando(true);
    setError("");
    const err = await alEnviar(t);
    setEnviando(false);
    if (err) setError(err);
    else {
      setTexto("");
      abajo.current = true;
    }
  }

  return (
    <div className="flex flex-col border border-line bg-white">
      <div ref={lista} className={`${alto} min-h-64 space-y-3 overflow-y-auto bg-soft p-3 sm:p-4`} aria-live="polite">
        {cargando && mensajes.length === 0 ? <p className="py-10 text-center text-sm text-ink-soft">Cargando…</p> : null}
        {!cargando && mensajes.length === 0 ? vacio : null}
        {mensajes.map((m) => {
          const mio = m.autor === propio;
          return (
            <div key={m.id} className={`flex ${mio ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[85%] px-3.5 py-2.5 text-[0.95rem] leading-snug shadow-soft sm:max-w-[75%] ${mio ? "bg-brand-900 text-white" : "border border-line bg-white text-ink"}`}>
                {!mio && <p className="mb-0.5 text-xs font-bold text-brand-700">{m.autor === "equipo" ? `${m.autor_nombre ?? "Equipo"} · Bertona Seguros` : m.autor_nombre ?? "Cliente"}</p>}
                <p className="whitespace-pre-wrap break-words">{m.texto}</p>
                <p className={`mt-1 text-right text-[11px] ${mio ? "text-brand-100" : "text-ink-soft"}`}>
                  {horaChat(m.creado)}{mio && m.leido ? " · Leído" : ""}
                </p>
              </div>
            </div>
          );
        })}
      </div>
      <form
        className="border-t border-line p-3"
        onSubmit={(e) => {
          e.preventDefault();
          void enviar();
        }}
      >
        {error && <p role="alert" className="mb-2 text-sm font-semibold text-red-700">{error}</p>}
        <div className="flex items-end gap-2">
          <label className="sr-only" htmlFor="chat-texto">Mensaje</label>
          <textarea
            id="chat-texto"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void enviar();
              }
            }}
            rows={2}
            maxLength={2000}
            placeholder={placeholder ?? "Escribí tu mensaje…"}
            className="min-h-12 flex-1 resize-none border border-line bg-white px-3 py-2.5 text-base text-ink focus:border-brand-500"
          />
          <button type="submit" disabled={enviando || !texto.trim()} className="inline-flex min-h-12 items-center bg-accent-500 px-5 text-base font-bold text-brand-900 hover:bg-accent-400 disabled:opacity-50">
            {enviando ? "…" : "Enviar"}
          </button>
        </div>
        <p className="mt-1 hidden text-xs text-ink-soft sm:block">Enter envía · Shift + Enter para un renglón nuevo</p>
      </form>
    </div>
  );
}

/** Pide JSON y devuelve null si falló (sin conexión, sesión vencida, etc.). */
export async function pedirJson<T>(url: string, init?: RequestInit): Promise<{ ok: boolean; status: number; data: T | null }> {
  try {
    const r = await fetch(url, { cache: "no-store", ...init });
    return { ok: r.ok, status: r.status, data: (await r.json().catch(() => null)) as T | null };
  } catch {
    return { ok: false, status: 0, data: null };
  }
}

/** Repite `fn` cada `ms` mientras la pestaña está visible (y una vez al volver a ella). */
export function useCadaTanto(fn: () => void, ms: number, activo = true) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    if (!activo) return;
    const tick = () => {
      if (document.visibilityState === "visible") ref.current();
    };
    const id = setInterval(tick, ms);
    const vis = () => document.visibilityState === "visible" && ref.current();
    document.addEventListener("visibilitychange", vis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [ms, activo]);
}
