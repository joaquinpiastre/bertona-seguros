import Link from "next/link";
import { PolizaBloqueada, botonPagar } from "@/components/panel/Bloqueo";
import { Icono, type NombreIcono } from "@/components/panel/Iconos";
import { Badge, Card, Flash, btnGhost } from "@/components/panel/ui";
import { AVISO_CLIENTES } from "@/config/avisos";
import { EMPRESA, RECIBO_LEGAL, waLink } from "@/config/empresa";
import { dato, type Row } from "@/lib/api";
import { portalUsuario } from "@/lib/auth";
import { ESTADOS_POLIZA, certificadosDe, fecha, hoy, money, nombreSinExt, sumarDias } from "@/lib/format";

const ACCESOS: { href: string; titulo: string; texto: string; icono: NombreIcono }[] = [
  { href: "/portal/presentar", titulo: "Mis papeles", texto: "Mostrá tu seguro si te lo piden en la ruta", icono: "papeles" },
  { href: "/portal/siniestros", titulo: "Tuve un siniestro", texto: "Choque, robo u otro problema: avisanos acá", icono: "siniestro" },
  { href: "/portal/auxilio", titulo: "Auxilio mecánico", texto: "A quién llamar si te quedás en la ruta", icono: "auxilio" },
  { href: "/portal/tramite", titulo: "Hacer un trámite", texto: "Cambiar el auto, la patente o la cobertura", icono: "tramite" },
  { href: "/portal/chat", titulo: "Hablar con el equipo", texto: "Escribinos y te respondemos por acá", icono: "chat" },
];

export default async function PortalInicio({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const u = await portalUsuario();
  const h = hoy();
  const { c, polizas, cuotas, pagos, nContactos, bloqueadas, deuda } = await dato<{
    c: Row | null; polizas: Row[]; cuotas: Row[]; pagos: Row[]; nContactos: Row; bloqueadas: Row[]; deuda: Row;
  }>("portalInicio");
  const nombre = (c?.nombre ?? u.nombre).split(" ")[0];
  const nombreLindo = nombre.charAt(0) + nombre.slice(1).toLowerCase();
  const total = cuotas.reduce((s, x) => s + x.importe, 0);
  // La cuota va arriba solo si está vencida o vence en 5 días o menos; si no, queda debajo de los últimos pagos.
  const urgente = cuotas.some((x) => x.venc <= sumarDias(h, 5));
  const proximoPago = cuotas.length > 0 && (
        <section className="mb-6 border-2 border-accent-500 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">{cuotas.length > 1 ? "Tus próximas cuotas a pagar" : "Tu próxima cuota a pagar"}</p>
              <p className="mt-1 font-display text-4xl font-semibold text-brand-900">{money(total)}</p>
              {deuda.n > 0 && <p className="mt-1 text-sm font-semibold text-red-700">Tenés {deuda.n} cuota{deuda.n > 1 ? "s" : ""} vencida{deuda.n > 1 ? "s" : ""} por {money(deuda.total)} en total</p>}
            </div>
            <Link href="/portal/pagar" className={botonPagar}>PAGAR</Link>
          </div>
          <ul className="mt-5 divide-y divide-line border-t border-line text-sm">
            {cuotas.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span>
                  <strong className="text-brand-900">{[x.riesgo, x.dominio].filter(Boolean).join(" · ") || x.compania}</strong>
                  <span className="block text-xs text-ink-soft">{x.compania} · Póliza {x.poliza} · Cuota {x.numero}/{x.cuotas_cant} · vence el {fecha(x.venc)}</span>
                  {x.pendientes > 1 && <span className="block text-xs text-ink-soft">Te quedan {x.pendientes - 1} cuota{x.pendientes - 1 > 1 ? "s" : ""} más después de esta.</span>}
                </span>
                <span className="flex items-center gap-3"><strong>{money(x.importe)}</strong>{x.venc < h ? <Badge tono="rojo">Vencida</Badge> : <Badge tono="ambar">A vencer</Badge>}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-ink-soft">Si querés pagar más de una cuota juntas, tocá PAGAR: ahí elegís cuáles. Se hace un solo recibo.</p>
        </section>
  );

  return (
    <>
      <h1 className="text-2xl text-brand-900 sm:text-3xl">Hola, {nombreLindo}</h1>
      <p className="mb-6 mt-1 text-sm text-ink-soft">Este es el resumen de tu cuenta en Bertona Seguros.</p>
      <Flash sp={sp} />

      {bloqueadas.map((p) => (
        <div key={p.id} className="mb-4"><PolizaBloqueada p={p} /></div>
      ))}

      {urgente && proximoPago}

      {AVISO_CLIENTES && (
        <section aria-labelledby="aviso-clientes" className="mb-6 border-2 border-accent-500 border-l-8 bg-white p-5 sm:p-6">
          <div className="flex gap-4">
            <span className="hidden h-12 w-12 shrink-0 place-items-center bg-accent-500/15 text-accent-600 sm:grid"><Icono n="aviso" className="h-7 w-7" /></span>
            <div>
              <h2 id="aviso-clientes" className="text-xl text-brand-900">{AVISO_CLIENTES.titulo}</h2>
              {AVISO_CLIENTES.parrafos.map((t) => <p key={t} className="mt-2 text-base leading-relaxed text-ink">{t}</p>)}
              <p className="mt-2 text-base font-semibold text-brand-900">{AVISO_CLIENTES.firma}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <a href={waLink(AVISO_CLIENTES.consulta)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center bg-[#1fa855] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#188a45]">Consultar por WhatsApp</a>
                <a href={`tel:${EMPRESA.telefonoTel}`} className={btnGhost}>Llamar a la oficina</a>
              </div>
            </div>
          </div>
        </section>
      )}
      {cuotas.length === 0 && polizas.length > 0 && (
        <div className="mb-6 border-l-4 border-emerald-600 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">No tenés cuotas pendientes. ¡Estás al día!</div>
      )}

      {nContactos.n === 0 && (
        <div className="mb-6 border-l-4 border-amber-500 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Todavía no cargaste contactos de emergencia. <Link href="/portal/contactos" className="font-semibold underline">Agregalos ahora</Link>.
        </div>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        {ACCESOS.map((a) => (
          <Link key={a.href} href={a.href} className="group flex items-center gap-4 border border-line bg-white p-5 transition hover:border-brand-500 hover:shadow-lift">
            <span className="grid h-16 w-16 shrink-0 place-items-center bg-brand-50 text-brand-700 group-hover:bg-brand-700 group-hover:text-white"><Icono n={a.icono} className="h-9 w-9" /></span>
            <span><strong className="block font-display text-xl text-brand-900">{a.titulo}</strong><span className="text-base text-ink-soft">{a.texto}</span></span>
          </Link>
        ))}
      </div>

      <Card title="Siniestros y consultas" className="mb-6">
        <p className="text-sm text-ink-soft">Ante un siniestro mantené la calma, resguardá a las personas, juntá datos y fotos y avisanos de inmediato. Te guiamos paso a paso.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/portal/siniestros" className="inline-flex bg-accent-500 px-4 py-2.5 text-sm font-semibold text-brand-900 hover:bg-accent-400">Denunciar un siniestro</Link>
          <a href={waLink("Hola! Tuve un siniestro y necesito ayuda.")} target="_blank" rel="noopener noreferrer" className={btnGhost}>Avisar por WhatsApp</a>
          <a href={`tel:${EMPRESA.telefonoTel}`} className={btnGhost}>Llamar a la oficina</a>
        </div>
      </Card>

      <Card title="Mis pólizas" actions={<Link href="/portal/polizas" className="text-sm font-semibold text-brand-700 hover:underline">Ver detalle</Link>}>
        {polizas.length === 0 ? <p className="text-sm text-ink-soft">No tenés pólizas activas para mostrar.</p> : (
          <ul className="divide-y divide-line">
            {polizas.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <span>
                  <strong className="text-brand-900">{p.compania}</strong> · {p.ramo} <Badge tono={p.estado === "vigente" ? "verde" : "ambar"}>{ESTADOS_POLIZA[p.estado]}</Badge>
                  <span className="block text-xs text-ink-soft">Póliza {p.numero}{p.riesgo ? ` · ${p.riesgo}` : ""}{p.dominio ? ` · ${p.dominio}` : ""}{p.hasta ? ` · vigente hasta ${fecha(p.hasta)}` : ""}</span>
                </span>
                <span className="flex flex-wrap gap-2">
                  {p.doc_poliza && <a href={`/api/documento/${p.doc_poliza}`} target="_blank" className={`${btnGhost} !px-3 !py-1.5 !text-xs`}>Póliza</a>}
                  {certificadosDe(p).map((d, i, todos) => (
                    <a key={d.id} href={`/api/documento/${d.id}`} target="_blank" className={`${btnGhost} !px-3 !py-1.5 !text-xs`}>
                      {todos.length > 1 ? `Certificado ${nombreSinExt(d.nombre) || i + 1}` : "Certificado"}
                    </a>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Últimos pagos" className="mt-6" actions={<Link href="/portal/pagos" className="text-sm font-semibold text-brand-700 hover:underline">Ver todos</Link>}>
        {pagos.length === 0 ? <p className="text-sm text-ink-soft">Todavía no hay pagos registrados.</p> : (
          <ul className="divide-y divide-line">
            {pagos.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <span><strong>{money(p.importe)}</strong> · {fecha(p.fecha)}<span className="block text-xs text-ink-soft">Póliza {p.poliza} · Recibo N° {String(p.recibo_nro).padStart(6, "0")}</span></span>
                <a href={`/api/recibo/${p.id}`} target="_blank" className="text-xs font-semibold text-brand-700 hover:underline">Descargar recibo</a>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {!urgente && cuotas.length > 0 && <div className="mt-6">{proximoPago}</div>}

      <p className="mt-8 border-t border-line pt-5 text-center text-xs font-semibold leading-relaxed text-ink">{RECIBO_LEGAL}</p>
    </>
  );
}
