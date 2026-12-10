/**
 * Mensaje predeterminado para avisar a los ganadores por WhatsApp (lo edita la oficina desde el historial de sorteos).
 * Se guarda en sorteo_config; si no se cargó ninguno se usa el de ejemplo.
 * Marcadores: {nombre} (primer nombre), {nombre_completo}, {premio}, {sorteo}, {codigo}.
 */
import { requireSorteo } from "../auth";
import { q, q1 } from "../db";
import { ir, txt } from "../flash";

const CLAVE = "mensaje_ganador";

export const MENSAJE_GANADOR_POR_DEFECTO =
  "¡Hola {nombre}! Te escribimos de Bertona Seguros para contarte que saliste sorteado/a en el {sorteo}. Tu premio: {premio}. " +
  "Respondé este mensaje para coordinar la entrega. ¡Felicitaciones!";

export async function leerMensajeGanador(): Promise<string> {
  const r = await q1("SELECT valor FROM sorteo_config WHERE clave = $1", [CLAVE]);
  return String(r?.valor ?? "").trim() || MENSAJE_GANADOR_POR_DEFECTO;
}

const VOLVER_OK = /^\/admin\/sorteo(\/|\?|$)/;

export const ACCIONES_MENSAJES: Record<string, (fd: FormData) => Promise<void>> = {
  /** Guarda el mensaje para los ganadores. Vacío (o «restaurar») vuelve al de ejemplo. */
  async guardarMensajeGanador(fd) {
    await requireSorteo();
    const volver = VOLVER_OK.test(txt(fd, "volver")) ? txt(fd, "volver") : "/admin/sorteo/semanal";
    const texto = String(fd.get("mensaje") ?? "").replace(/\r\n/g, "\n").trim().slice(0, 1000);
    if (txt(fd, "restaurar") === "1" || !texto) {
      await q("DELETE FROM sorteo_config WHERE clave = $1", [CLAVE]);
      ir(volver, "ok", "Se volvió al mensaje original para los ganadores.");
    }
    await q(
      "INSERT INTO sorteo_config (clave, valor) VALUES ($1, $2) ON CONFLICT (clave) DO UPDATE SET valor = EXCLUDED.valor",
      [CLAVE, texto]
    );
    ir(volver, "ok", "Mensaje para los ganadores guardado: ya se usa en los botones de WhatsApp del historial.");
  },
};
