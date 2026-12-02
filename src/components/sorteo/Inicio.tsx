import Image from "next/image";
import Link from "next/link";
import { datosPublicos } from "@/lib/sorteo/api";
import { PREMIO_POR_DEFECTO, diaCorto, fechaCorta, fechaSorteoTexto } from "@/lib/sorteo/comun";
import { FormularioSorteo } from "./Formulario";
import { Cuadros, IconoBandera, IconoCalendario, IconoTrofeo, IconoWhatsapp } from "./Publico";

/** Foto del premio (la moto) con la etiqueta «Premio». La usan la portada del sitio y la página del QR. */
export function FotoPremio({ premio, sizes, prioridad = false, className = "" }: { premio: string; sizes: string; prioridad?: boolean; className?: string }) {
  return (
    <figure className={`relative aspect-square w-full overflow-hidden rounded-[1.75rem] border-[5px] border-white bg-brand-800 shadow-card-lift ${className}`}>
      <Image src="/images/sorteo-moto.jpg" alt={`El premio del sorteo: ${premio}`} fill priority={prioridad} quality={85} sizes={sizes} className="object-cover object-[center_86%]" />
      <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-sun-400 px-3 py-1.5 text-xs font-extrabold uppercase tracking-[0.18em] text-brand-900 shadow-card">
        <IconoTrofeo className="h-4 w-4" /> Premio
      </span>
      <span aria-hidden className="absolute right-3 top-3 grid h-[4.5rem] w-[4.5rem] rotate-12 place-items-center rounded-full bg-white text-center font-head text-[0.8rem] font-extrabold uppercase leading-tight text-brand-900 shadow-card">
        Gratis
        <span className="sr-only"> para participar</span>
      </span>
      <figcaption className="absolute inset-x-3 bottom-3 overflow-hidden rounded-xl bg-brand-900/90 text-white backdrop-blur-sm">
        <Cuadros className="h-1.5" tam={3} />
        <p className="px-3.5 py-2 text-base font-extrabold leading-snug sm:text-lg">{premio}</p>
      </figcaption>
    </figure>
  );
}

/**
 * Sección del sorteo en la portada del sitio (debajo de «¿Qué necesitás hoy?»). Solo aparece si hay un sorteo activo
 * abierto o por empezar; si no hay, o si el sistema no responde, no se muestra nada y la portada sigue igual.
 */
export async function SorteoInicio() {
  const { estado, sorteo } = await datosPublicos();
  if (!sorteo || (estado !== "abierto" && estado !== "proximo")) return null;
  const premio = sorteo.premio.trim() || PREMIO_POR_DEFECTO;
  const fechaSorteo = fechaSorteoTexto(sorteo.fecha_sorteo);

  return (
    <section id="sorteo" aria-labelledby="titulo-sorteo-inicio" className="scroll-mt-28 px-4 pt-12 sm:px-6 sm:pt-16">
      <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[2rem] bg-brand-900 text-white shadow-card-lift">
        {/* Líneas de velocidad y bandera a cuadros */}
        <div aria-hidden className="pointer-events-none absolute inset-0 opacity-60"
          style={{ backgroundImage: "repeating-linear-gradient(-58deg, transparent 0 46px, rgb(32 128 200 / 0.10) 46px 50px, transparent 50px 96px, rgb(255 191 63 / 0.07) 96px 99px)" }} />
        <div aria-hidden className="pointer-events-none absolute -left-24 top-1/3 h-80 w-80 rounded-full bg-sky-500/25 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -right-24 bottom-0 h-72 w-72 rounded-full bg-sun-400/15 blur-3xl" />
        <Cuadros className="relative h-3" tam={6} />

        <div className="relative grid gap-10 px-5 py-10 sm:px-10 sm:py-12 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-14 lg:py-14">
          <div>
            <p className="inline-flex items-start gap-2 rounded-2xl border border-sun-400/50 bg-sun-400/10 px-3.5 py-2 text-[0.7rem] font-extrabold uppercase leading-snug tracking-[0.12em] text-sun-400 sm:rounded-full sm:text-xs sm:tracking-[0.16em]">
              <IconoBandera className="h-4 w-4 shrink-0" /> <span>Sponsor oficial · Gran Premio de Speedway</span>
            </p>
            <h2 id="titulo-sorteo-inicio" className="mt-4 text-[2.4rem] leading-[1.04] sm:text-5xl lg:text-[3.4rem]">
              ¡Ganate esta <span className="text-sun-400">moto 110!</span>
            </h2>
            <p className="mt-4 max-w-xl text-[1.05rem] leading-relaxed text-sky-100 sm:text-lg">
              Somos sponsor oficial del Gran Premio de Speedway de San Rafael, Mendoza, y lo festejamos sorteando una moto. Anotarte es gratis y te lleva un minuto.
            </p>

            <div className="mt-7 grid items-start gap-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:grid-cols-1 xl:grid-cols-2">
              <FotoPremio premio={premio} sizes="(min-width: 1280px) 330px, (min-width: 1024px) 520px, (min-width: 640px) 50vw, 100vw" className="max-sm:mx-auto max-sm:max-w-md" />
              <ol className="space-y-3">
                {[
                  { n: "1", t: "Completá tus datos", d: "Nombre completo, DNI y teléfono." },
                  { n: "2", t: "Enviá tu código por WhatsApp", d: "Y tenés el doble de chances de ganar.", wa: true },
                  { n: "3", t: "Esperá el sorteo", d: fechaSorteo ? <span className="first-letter:uppercase inline-block">{fechaSorteo}</span> : "Si ganás, te avisamos por WhatsApp." },
                ].map((p) => (
                  <li key={p.n} className="flex items-start gap-3 rounded-2xl border border-white/12 bg-white/5 p-3.5">
                    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full font-head text-base font-extrabold ${p.wa ? "bg-[#1fa855] text-white" : "bg-sun-400 text-brand-900"}`}>
                      {p.wa ? <IconoWhatsapp className="h-5 w-5" /> : p.n}
                    </span>
                    <span>
                      <strong className="block text-[1.02rem] leading-snug">{p.t}</strong>
                      <span className="text-sm text-sky-100">{p.d}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          <div className="rounded-3xl bg-white p-5 text-ink shadow-card-lift sm:p-7">
            {estado === "abierto" ? (
              <>
                <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-sky-700">Sorteo de la moto</p>
                <h3 className="mt-1 text-2xl text-brand-900 sm:text-[1.7rem]">Participá gratis</h3>
                <div className="mt-5"><FormularioSorteo origen="web-inicio" /></div>
                {sorteo.fecha_fin && <p className="mt-4 text-center text-xs text-ink-soft">Podés anotarte hasta el {fechaCorta(sorteo.fecha_fin)} inclusive.</p>}
              </>
            ) : (
              <div className="py-6 text-center">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-sky-50 text-sky-700"><IconoCalendario className="h-7 w-7" /></span>
                <h3 className="mt-4 text-2xl text-brand-900">Muy pronto podés anotarte</h3>
                <p className="mt-2 leading-relaxed text-ink-soft">
                  La inscripción arranca el <strong className="text-brand-900">{diaCorto(sorteo.fecha_inicio)}</strong>. ¡Volvé ese día y participá gratis!
                </p>
              </div>
            )}
            <p className="mt-4 text-center text-xs text-ink-soft">
              Participar es gratis y no exige contratar ningún seguro. <Link href="/sorteo/bases" className="font-bold text-sky-700 underline underline-offset-2">Bases y condiciones</Link>
            </p>
          </div>
        </div>
        <Cuadros className="relative h-2" tam={4} />
      </div>
    </section>
  );
}
