import { Card, Flash, PageHead } from "@/components/panel/ui";
import { SorteadorSemanal } from "@/components/sorteo/admin/SorteadorSemanal";
import type { Row } from "@/lib/api";
import { datoSorteo } from "@/lib/sorteo/api";
import { ContactoGanador, MensajeGanadores } from "@/components/sorteo/admin/Ganadores";

type Datos = { personas: number; ya_ganaron: number; muestra: string[]; semana: string; historial: Row[]; mensaje_ganador: string };

export default async function SorteoSemanal({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const d = await datoSorteo<Datos>("semanal");
  return (
    <>
      <PageHead
        title="Sorteo semanal"
        sub="Se sortea entre todas las personas de la base de participantes, con una chance cada una. Nadie sale de la base: cada semana vuelven a participar todos. Cada sorteo queda guardado en el historial."
      />
      <Flash sp={sp} />

      <SorteadorSemanal personas={d.personas} yaGanaron={d.ya_ganaron} muestra={d.muestra} semana={d.semana} />

      <Card title="Historial de sorteos semanales" className="mt-6">
        <MensajeGanadores mensaje={d.mensaje_ganador} volver="/admin/sorteo/semanal" />
        {d.historial.length === 0 ? (
          <p className="text-sm text-ink-soft">Todavía no se hizo ningún sorteo semanal.</p>
        ) : (
          <ul className="-my-2 divide-y divide-line">
            {d.historial.map((s) => (
              <li key={s.id} className="py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <p className="font-semibold text-brand-900">
                    Sorteo N° {s.id} · {s.titulo}
                    {s.premio && <span className="font-normal text-ink"> · Premio: {s.premio}</span>}
                  </p>
                  <p className="text-sm text-ink-soft">{s.fecha}</p>
                </div>
                <p className="mt-0.5 text-xs text-ink-soft">
                  Entre {Number(s.participantes).toLocaleString("es-AR")} persona{s.participantes === 1 ? "" : "s"}
                  {s.sin_repetir ? " (sin repetir ganadores anteriores)" : ""} · Sorteó: {s.sorteado_por ?? "—"}
                </p>
                <ol className="mt-3 space-y-2">
                  {(s.ganadores as Row[]).map((g) => (
                    <li key={g.puesto} className="flex flex-wrap items-center justify-between gap-3 border border-line bg-soft px-3 py-2.5">
                      <span className="flex min-w-0 items-center gap-3">
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent-500 text-sm font-bold text-brand-900">{g.puesto}°</span>
                        <span className="min-w-0">
                          <strong className="block text-brand-900">{g.nombre}</strong>
                          <span className="block text-xs text-ink-soft">{g.codigo}{g.dni ? ` · DNI ${g.dni}` : ""}{g.localidad ? ` · ${g.localidad}` : ""}</span>
                        </span>
                      </span>
                      <ContactoGanador g={g} plantilla={d.mensaje_ganador} sorteo={`sorteo semanal (${String(s.titulo).toLowerCase()})`} premio={s.premio} />
                    </li>
                  ))}
                </ol>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
