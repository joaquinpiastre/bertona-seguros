/** Textos de WhatsApp de cobranza (sin nada del servidor, para poder probarlos solos). */
import type { Row } from "@/lib/api";
import { fecha, money } from "@/lib/format";

const primerNombre = (n: string) => n.split(" ")[0].charAt(0) + n.split(" ")[0].slice(1).toLowerCase();
const detalleBien = (f: Row) => [f.riesgo, f.dominio].filter(Boolean).join(" · ");

/**
 * 3er aviso (el último): corto y firme pero cordial. Lista lo que debe, avisa del riesgo de quedar sin cobertura y pide
 * que elija entre seguir con el seguro o darlo de baja; si no contesta en el día, se toma como baja.
 */
export function mensajeTercerAviso(filas: Row[]): string {
  const nombre = primerNombre(filas[0].cliente);
  const vencidas = filas.filter((f) => f.atraso > 0);
  const proximas = filas.filter((f) => f.atraso <= 0);
  const linea = (f: Row) =>
    `* ${detalleBien(f) || "Póliza"} — Póliza N° ${f.poliza} (${f.compania}) — Cuota ${f.numero} de ${f.cuotas_cant}, ${
      f.atraso > 0 ? `venció el ${fecha(f.venc)} (hace ${f.atraso} día${f.atraso === 1 ? "" : "s"})` : `vence el ${fecha(f.venc)}`
    }: ${money(f.importe)}`;
  return [
    `Hola ${nombre}, te escribimos de Bertona Seguros.`,
    "Ya te escribimos varias veces y todavía no registramos el pago de:",
    "",
    ...vencidas.map(linea),
    ...proximas.map(linea),
    ...(vencidas.length ? [`TOTAL ADEUDADO: ${money(filas[0].deuda_total)}`] : []),
    "",
    "Mientras la deuda siga pendiente, tu póliza puede quedar sin cobertura ante un siniestro, y no queremos que eso te pase.",
    "Necesitamos que nos confirmes qué querés hacer:",
    "1) Seguir con tu seguro: regularizá el pago a la brevedad.",
    "2) Darlo de baja: respondé este mensaje y lo gestionamos.",
    "",
    "En caso de no tener una contestación hoy, tomamos la falta de respuesta como la opción 2.",
    "",
    "¡Aguardo una respuesta! Bertona Seguros",
  ].join("\n");
}
