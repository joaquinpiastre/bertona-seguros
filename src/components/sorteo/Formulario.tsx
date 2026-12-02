"use client";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { inscribirse } from "@/lib/sorteo/acciones";
import type { EstadoInscripcion } from "@/lib/sorteo/comun";
import { IconoBandera, IconoWhatsapp } from "./Publico";

const CAMPOS_ORIGEN = ["src", "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"];

const lab = "block text-[0.95rem] font-bold text-brand-900";
const campo = (error: boolean) =>
  `mt-1.5 block w-full rounded-xl border-2 bg-white px-4 py-3.5 text-base text-ink placeholder:text-ink-soft/60 transition focus:border-sky-500 focus:outline-none focus:ring-4 focus:ring-sky-500/15 ${error ? "border-red-500" : "border-line"}`;

/**
 * Formulario del sorteo: nombre completo, DNI y teléfono. Es el mismo en la portada del sitio y en /sorteo (QR).
 * `origen`: de dónde se anotó cuando no viene de un QR con ?src= (por ejemplo "web-inicio").
 */
export function FormularioSorteo({ origen: origenFijo = "" }: { origen?: string }) {
  const [estado, enviar, enviando] = useActionState<EstadoInscripcion, FormData>(inscribirse, {});
  const [origen, setOrigen] = useState<Record<string, string>>({});
  const form = useRef<HTMLFormElement>(null);

  // De qué QR o campaña viene la persona (?src=cartel-pista, utm_*): se guarda con la inscripción.
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    setOrigen(Object.fromEntries(CAMPOS_ORIGEN.map((k) => [k, (sp.get(k) ?? (k === "src" ? origenFijo : "")).slice(0, 100)])));
  }, [origenFijo]);

  // Si hubo un error: se lleva el foco al campo a corregir (o al aviso).
  useEffect(() => {
    if (!estado.error) return;
    const aviso = form.current?.querySelector<HTMLElement>("[data-aviso]");
    const el = estado.campo ? form.current?.querySelector<HTMLElement>(`[name="${estado.campo}"]`) : null;
    aviso?.scrollIntoView({ block: "center", behavior: "smooth" });
    (el ?? aviso)?.focus({ preventScroll: true });
  }, [estado.intento, estado.error, estado.campo]);

  const v = estado.valores ?? {};
  const mal = (c: string) => estado.campo === c;

  return (
    // key: después de un error, el formulario se vuelve a armar con lo que la persona había escrito.
    <form ref={form} key={estado.intento ?? 0} action={enviar} className="relative space-y-5">
      {estado.error && (
        <div data-aviso tabIndex={-1} role="alert" className="rounded-xl border-l-4 border-red-600 bg-red-50 px-4 py-3 text-[0.95rem] font-semibold text-red-900 outline-none">
          {estado.error}
        </div>
      )}

      <label className={lab}>
        Nombre completo <span className="text-red-600">*</span>
        <input name="nombre" required minLength={3} maxLength={80} autoComplete="name" autoCapitalize="words" placeholder="Ej: Juan Pérez"
          defaultValue={v.nombre} aria-invalid={mal("nombre") || undefined} className={campo(mal("nombre"))} />
      </label>

      <label className={lab}>
        DNI <span className="text-red-600">*</span>
        <input name="dni" required inputMode="numeric" maxLength={12} autoComplete="off" placeholder="Ej: 30123456"
          defaultValue={v.dni} aria-invalid={mal("dni") || undefined} className={campo(mal("dni"))} />
        <span className="mt-1 block text-sm font-normal text-ink-soft">Solo números. Se participa una sola vez por DNI.</span>
      </label>

      <label className={lab}>
        Teléfono (WhatsApp) <span className="text-red-600">*</span>
        <input name="whatsapp" type="tel" inputMode="tel" required maxLength={25} autoComplete="tel" placeholder="Ej: 260 4123456"
          defaultValue={v.whatsapp} aria-invalid={mal("whatsapp") || undefined} className={campo(mal("whatsapp"))} />
        <span className="mt-1 block text-sm font-normal text-ink-soft">Con código de área. Si ganás, te escribimos ahí.</span>
      </label>

      <label className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-3.5 text-[0.92rem] leading-snug text-ink ${mal("acepta") ? "border-red-500 bg-red-50" : "border-line bg-soft"}`}>
        <input type="checkbox" name="acepta" required defaultChecked={v.acepta === "on"} className="mt-0.5 h-6 w-6 shrink-0 cursor-pointer accent-[var(--sky-500)]" />
        <span>
          Soy mayor de 18, acepto las{" "}
          <Link href="/sorteo/bases" target="_blank" className="font-bold text-sky-700 underline underline-offset-2">bases y condiciones</Link>{" "}
          y acepto que Bertona Seguros me envíe mensajes por WhatsApp.<span className="text-red-600">{" "}*</span>
        </span>
      </label>

      {CAMPOS_ORIGEN.map((k) => <input key={k} type="hidden" name={k} value={origen[k] ?? ""} />)}
      {/* Trampa para robots: una persona no lo ve ni lo completa. */}
      <div aria-hidden="true" className="absolute -left-[9999px] top-0 h-px w-px overflow-hidden">
        <label>No completar este campo<input name="bz_extra" tabIndex={-1} autoComplete="off" defaultValue="" /></label>
      </div>

      <button type="submit" disabled={enviando} className="flex min-h-16 w-full items-center justify-center gap-2.5 rounded-2xl bg-sun-400 px-6 py-4 text-lg font-extrabold text-brand-900 shadow-card transition hover:bg-sun-500 active:scale-[0.99] disabled:opacity-70">
        <IconoBandera className="h-6 w-6" />
        {enviando ? "Enviando…" : "Quiero participar"}
      </button>

      <p className="flex items-start gap-2.5 rounded-xl bg-[#1fa855]/10 px-3.5 py-3 text-[0.92rem] leading-snug text-[#11683a]">
        <IconoWhatsapp className="mt-0.5 h-5 w-5 shrink-0 text-[#1fa855]" />
        <span>Después de anotarte, <strong>enviá tus datos por WhatsApp y tenés el doble de chances</strong> de ganar.</span>
      </p>
    </form>
  );
}
