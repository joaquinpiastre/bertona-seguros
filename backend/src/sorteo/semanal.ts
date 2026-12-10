/**
 * Sorteo semanal: se sortea entre TODAS las personas de la base de participantes (de todos los sorteos).
 * No saca ni marca a nadie: la base queda intacta y la semana siguiente vuelven a participar todos.
 * Cada persona tiene una chance (si se anotó en más de un sorteo, cuenta una sola vez, por DNI).
 * Cada sorteo queda guardado en el historial con una copia de los datos de los ganadores.
 */
import { randomInt } from "node:crypto";
import { requireSorteo } from "../auth";
import { q, q1 } from "../db";
import { txt } from "../flash";
import { hoy } from "../format";
import { leerMensajeGanador } from "./mensajes";
import { waDigitos, whatsappOculto, whatsappVisible } from "./whatsapp";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const ZONA = "America/Argentina/Buenos_Aires";
export const MAX_GANADORES = 10;

/** Una fila por persona (la inscripción más reciente). "persona" identifica a la misma persona en distintos sorteos. */
const PERSONAS = `SELECT DISTINCT ON (persona) id, codigo, nombre, dni, whatsapp, localidad, persona
  FROM (SELECT p.*, COALESCE('dni:' || p.dni, 'tel:' || p.whatsapp) AS persona FROM sorteo_participantes p) x
  ORDER BY persona, id DESC`;

/** Las personas que pueden salir: todas, o (sin repetir) las que todavía no ganaron un sorteo semanal. */
const elegibles = (sinRepetir: boolean) =>
  sinRepetir ? `SELECT * FROM (${PERSONAS}) t WHERE NOT EXISTS (SELECT 1 FROM sorteo_semanal_ganadores g WHERE g.persona = t.persona)` : PERSONAS;

/** "Semana del 07/12 al 13/12" (lunes a domingo de la semana de hoy, hora de Argentina). */
function semanaDe(h = hoy()): string {
  const [y, m, d] = h.split("-").map(Number);
  const dia = new Date(Date.UTC(y, m - 1, d));
  const lunes = new Date(dia.getTime() - ((dia.getUTCDay() + 6) % 7) * 86_400_000);
  const domingo = new Date(lunes.getTime() + 6 * 86_400_000);
  const dm = (f: Date) => `${String(f.getUTCDate()).padStart(2, "0")}/${String(f.getUTCMonth() + 1).padStart(2, "0")}`;
  return `Semana del ${dm(lunes)} al ${dm(domingo)}`;
}

const limpiar = (v: unknown, max: number) =>
  String(v ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

async function historial() {
  const filas = await q(
    `SELECT s.id, s.titulo, s.premio, s.participantes, s.sin_repetir, s.sorteado_por,
            to_char(s.creado AT TIME ZONE '${ZONA}', 'DD/MM/YYYY HH24:MI') AS fecha,
            COALESCE(json_agg(json_build_object('puesto', g.puesto, 'codigo', g.codigo, 'nombre', g.nombre, 'dni', g.dni,
                                                'whatsapp', g.whatsapp, 'localidad', g.localidad) ORDER BY g.puesto)
                     FILTER (WHERE g.id IS NOT NULL), '[]'::json) AS ganadores
     FROM sorteo_semanales s LEFT JOIN sorteo_semanal_ganadores g ON g.semanal_id = s.id
     GROUP BY s.id ORDER BY s.id DESC LIMIT 200`
  );
  return filas.map((s) => ({
    ...s,
    ganadores: (s.ganadores as Row[]).map((g) => ({ ...g, wa: waDigitos(g.whatsapp), wa_visible: whatsappVisible(g.whatsapp) })),
  }));
}

export const DATOS_SEMANAL: Record<string, (sp: URLSearchParams) => Promise<unknown>> = {
  /** Pantalla del sorteo semanal: cuántas personas hay, códigos para la animación e historial. */
  async semanal() {
    await requireSorteo();
    const [cuenta, muestra, lista, mensaje] = await Promise.all([
      q1(
        `SELECT COUNT(*)::int AS personas,
                COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM sorteo_semanal_ganadores g WHERE g.persona = t.persona))::int AS ya_ganaron
         FROM (${PERSONAS}) t`
      ),
      q(`SELECT codigo FROM (${PERSONAS}) t ORDER BY random() LIMIT 150`),
      historial(),
      leerMensajeGanador(),
    ]);
    return {
      personas: cuenta!.personas,
      ya_ganaron: cuenta!.ya_ganaron,
      muestra: muestra.map((m) => m.codigo),
      semana: semanaDe(),
      historial: lista,
      mensaje_ganador: mensaje,
    };
  },
};

export const ACCIONES_SEMANAL: Record<string, (fd: FormData) => Promise<Row | void>> = {
  /** Sortea los ganadores de la semana y los guarda en el historial. Con prueba=1 no se guarda nada. */
  async sortearSemanal(fd) {
    const yo = await requireSorteo();
    const prueba = txt(fd, "prueba") === "1";
    const sinRepetir = txt(fd, "sin_repetir") === "1";
    const cantidad = Math.min(MAX_GANADORES, Math.max(1, Math.trunc(Number(txt(fd, "cantidad"))) || 1));
    const premio = limpiar(fd.get("premio"), 200);
    const titulo = semanaDe();

    const pozo = await q(elegibles(sinRepetir));
    if (!pozo.length) {
      return { ok: false, error: sinRepetir ? "Todas las personas de la base ya ganaron un sorteo semanal. Destildá «no repetir ganadores» para sortear entre todos." : "Todavía no hay personas en la base de participantes." };
    }
    if (pozo.length < cantidad) {
      return { ok: false, error: `Hay ${pozo.length} persona${pozo.length === 1 ? "" : "s"} para sortear: no alcanza para ${cantidad} ganadores.` };
    }

    // Generador criptográfico: se mezclan al azar los primeros lugares de la lista (Fisher-Yates) y esos son los ganadores.
    const lista = [...pozo];
    for (let i = 0; i < cantidad; i++) {
      const j = i + randomInt(lista.length - i);
      [lista[i], lista[j]] = [lista[j], lista[i]];
    }
    const ganadores = lista.slice(0, cantidad).map((p, i) => ({
      puesto: i + 1, participante_id: p.id, persona: p.persona, codigo: p.codigo, nombre: p.nombre, dni: p.dni ?? null,
      whatsapp: p.whatsapp, localidad: p.localidad ?? "",
    }));

    let id: number | null = null;
    if (!prueba) {
      // Todo en una sola sentencia: se guarda el sorteo con sus ganadores, o nada.
      const r = await q1(
        `WITH s AS (
           INSERT INTO sorteo_semanales (titulo, premio, participantes, sin_repetir, sorteado_por) VALUES ($1, $2, $3, $4, $5) RETURNING id
         ), g AS (
           INSERT INTO sorteo_semanal_ganadores (semanal_id, puesto, participante_id, persona, codigo, nombre, dni, whatsapp, localidad)
           SELECT s.id, x.puesto, x.participante_id, x.persona, x.codigo, x.nombre, x.dni, x.whatsapp, x.localidad
           FROM s, json_to_recordset($6::json) AS x(puesto int, participante_id int, persona text, codigo text, nombre text, dni text, whatsapp text, localidad text)
         )
         SELECT id FROM s`,
        [titulo, premio, pozo.length, sinRepetir, yo.nombre, JSON.stringify(ganadores)]
      );
      id = r!.id;
    }

    return {
      ok: true,
      prueba,
      id,
      titulo,
      premio,
      participantes: pozo.length,
      ganadores: ganadores.map((g) => ({ puesto: g.puesto, codigo: g.codigo, nombre: g.nombre, localidad: g.localidad, wa_oculto: whatsappOculto(g.whatsapp) })),
    };
  },
};
