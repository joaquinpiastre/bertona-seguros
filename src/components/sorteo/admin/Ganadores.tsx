import { SubmitButton } from "@/components/panel/Cliente";
import { inputCls } from "@/components/panel/ui";
import type { Row } from "@/lib/api";
import { guardarMensajeGanador } from "@/lib/sorteo/acciones";
import { MARCADORES_GANADOR, enlaceWhatsapp, mensajeGanador } from "@/lib/sorteo/comun";

/** Editor del mensaje predeterminado para los ganadores (se usa en los botones «Enviar mensaje» del historial). */
export function MensajeGanadores({ mensaje, volver }: { mensaje: string; volver: string }) {
  return (
    <details className="mb-5 border border-line bg-soft">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-semibold text-brand-900">
        <span>Mensaje predeterminado para los ganadores</span>
        <span className="text-sm font-normal text-brand-700 underline underline-offset-4">Ver / cambiar</span>
      </summary>
      <div className="border-t border-line bg-white p-4">
        <p className="mb-3 whitespace-pre-line rounded bg-emerald-50 px-3 py-2 text-sm text-emerald-950">{mensaje}</p>
        <form action={guardarMensajeGanador}>
          <input type="hidden" name="volver" value={volver} />
          <label className="block text-sm font-semibold text-brand-900">
            Cambiar el mensaje
            <textarea name="mensaje" defaultValue={mensaje} rows={4} maxLength={1000} className={`${inputCls} mt-1`} />
          </label>
          <p className="mt-2 text-xs text-ink-soft">
            Se completan solos: {MARCADORES_GANADOR.map(([m, t], i) => <span key={m}>{i > 0 && " · "}<code className="font-semibold text-brand-800">{m}</code> {t}</span>)}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <SubmitButton variant="primary" small pendiente="Guardando…">Guardar mensaje</SubmitButton>
            <button type="submit" name="restaurar" value="1" className="min-h-10 px-3 text-sm font-semibold text-ink-soft underline underline-offset-4 hover:text-brand-800">
              Volver al mensaje original
            </button>
          </div>
        </form>
      </div>
    </details>
  );
}

/** Teléfono del ganador bien visible, con «Enviar mensaje» (WhatsApp con el mensaje ya escrito) y «Llamar». */
/** g: fila del historial (wa, wa_visible, nombre, codigo). */
export function ContactoGanador({ g, plantilla, sorteo, premio }: { g: Row; plantilla: string; sorteo: string; premio?: string | null }) {
  const texto = mensajeGanador(plantilla, { nombre: g.nombre, premio, sorteo, codigo: g.codigo });
  return (
    <div className="flex flex-wrap items-center gap-2">
      <a href={`tel:+${g.wa}`} className="whitespace-nowrap text-lg font-bold tracking-wide text-brand-900 underline-offset-4 hover:underline">{g.wa_visible}</a>
      <span className="flex flex-wrap gap-2">
        <a href={enlaceWhatsapp(g.wa, texto)} target="_blank" rel="noopener noreferrer"
          className="inline-flex min-h-10 items-center whitespace-nowrap bg-[#1fa855] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#188a45]">
          Enviar mensaje
        </a>
        <a href={`tel:+${g.wa}`} className="inline-flex min-h-10 items-center whitespace-nowrap border border-line bg-white px-3.5 py-2 text-sm font-semibold text-brand-800 hover:border-brand-500">
          Llamar
        </a>
      </span>
    </div>
  );
}
