/**
 * Chat de soporte: cada cliente tiene una conversación con el equipo de Bertona.
 * Rutas montadas en /chat (pasan por el control de clave interna + sesión del servidor).
 *  - /chat/cliente           el cliente logueado ve y escribe en SU conversación (el id sale de la sesión, nunca del pedido).
 *  - /chat/admin/...         el equipo ve la bandeja, responde y recibe el aviso de mensajes nuevos.
 */
import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { portalUsuario, requireAdmin } from "./auth";
import { q, q1 } from "./db";
import { Redirigir } from "./flash";

export const rutasChat = new Hono();

const MAX_TEXTO = 2000;
const COLS = `m.id, m.autor, m.autor_nombre, m.texto, m.creado, (m.leido_en IS NOT NULL) AS leido`;

const texto = (v: unknown) =>
  String(v ?? "")
    .replace(/\r\n/g, "\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .replace(/\n{4,}/g, "\n\n\n")
    .trim();

const idDe = (v: unknown) => Math.max(0, Math.trunc(Number(v)) || 0);

// Límite de mensajes por cliente (en memoria): evita que alguien llene el chat de golpe.
const envios = new Map<number, number[]>();
function puedeEnviar(clienteId: number) {
  const ahora = Date.now();
  const lista = (envios.get(clienteId) ?? []).filter((t) => ahora - t < 60 * 60_000);
  const ultimoMinuto = lista.filter((t) => ahora - t < 60_000).length;
  if (ultimoMinuto >= 10 || lista.length >= 120) return false;
  lista.push(ahora);
  envios.set(clienteId, lista);
  if (envios.size > 5000) for (const [k, v] of envios) if (!v.some((t) => ahora - t < 60 * 60_000)) envios.delete(k);
  return true;
}

async function json(c: Context) {
  return ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
}

/** Corre la función y traduce los errores como el resto de la API (redirección al ingreso si no hay sesión). */
async function responder(c: Context, donde: string, fn: () => Promise<unknown>) {
  try {
    return c.json(await fn());
  } catch (e) {
    if (e instanceof Redirigir) return c.json({ redirect: e.url }, 401);
    console.error("[chat]", donde, e);
    return c.json({ error: "Error interno" }, 500);
  }
}

// ───── Cliente ─────
rutasChat.get("/cliente", (c) =>
  responder(c, "cliente", async () => {
    const u = await portalUsuario();
    const desde = idDe(c.req.query("desde"));
    // Con leer=1 (el cliente tiene el chat abierto) los mensajes del equipo quedan leídos.
    if (c.req.query("leer") === "1") {
      await q("UPDATE chat_mensajes SET leido_en = now() WHERE cliente_id = $1 AND autor = 'equipo' AND leido_en IS NULL", [u.cliente_id]);
    }
    const [mensajes, sinLeer] = await Promise.all([
      c.req.query("solo") === "contador"
        ? Promise.resolve([])
        : q(`SELECT ${COLS} FROM chat_mensajes m WHERE m.cliente_id = $1 AND m.id > $2 ORDER BY m.id LIMIT 300`, [u.cliente_id, desde]),
      q1("SELECT COUNT(*)::int AS n FROM chat_mensajes WHERE cliente_id = $1 AND autor = 'equipo' AND leido_en IS NULL", [u.cliente_id]),
    ]);
    return { mensajes, sinLeer: sinLeer!.n };
  })
);

rutasChat.post("/cliente", bodyLimit({ maxSize: 16 * 1024 }), (c) =>
  responder(c, "cliente-enviar", async () => {
    const u = await portalUsuario();
    const t = texto((await json(c)).texto);
    if (!t) return { ok: false, error: "Escribí tu mensaje." };
    if (t.length > MAX_TEXTO) return { ok: false, error: `El mensaje es muy largo (máximo ${MAX_TEXTO} caracteres).` };
    if (!puedeEnviar(u.cliente_id)) return { ok: false, error: "Enviaste muchos mensajes seguidos. Esperá un momento y probá de nuevo." };
    const m = await q1(
      `INSERT INTO chat_mensajes (cliente_id, autor, autor_nombre, texto) VALUES ($1, 'cliente', $2, $3)
       RETURNING id, autor, autor_nombre, texto, creado, FALSE AS leido`,
      [u.cliente_id, u.nombre, t]
    );
    return { ok: true, mensaje: m };
  })
);

// ───── Equipo ─────
/** Conversaciones: la más reciente arriba, con cuántos mensajes del cliente quedan sin leer. */
rutasChat.get("/admin/bandeja", (c) =>
  responder(c, "bandeja", async () => {
    await requireAdmin();
    const conversaciones = await q(
      `WITH ult AS (SELECT DISTINCT ON (cliente_id) cliente_id, id, texto, autor, creado FROM chat_mensajes ORDER BY cliente_id, id DESC)
       SELECT ult.cliente_id, ult.id AS ultimo_id, ult.texto, ult.autor, ult.creado, cl.nombre,
              (SELECT COUNT(*)::int FROM chat_mensajes m WHERE m.cliente_id = ult.cliente_id AND m.autor = 'cliente' AND m.leido_en IS NULL) AS sin_leer
       FROM ult JOIN clientes cl ON cl.id = ult.cliente_id
       ORDER BY ult.id DESC LIMIT 300`
    );
    return { conversaciones };
  })
);

/** Mensajes de una conversación. Al abrirla, los mensajes del cliente quedan leídos. */
rutasChat.get("/admin/conversacion", (c) =>
  responder(c, "conversacion", async () => {
    await requireAdmin();
    const clienteId = idDe(c.req.query("cliente"));
    const cliente = await q1(
      `SELECT c.id, c.nombre, c.documento, c.telefono,
              EXISTS (SELECT 1 FROM usuarios u WHERE u.cliente_id = c.id AND u.rol = 'socio' AND u.activo AND u.tiene_clave) AS puede_ingresar
       FROM clientes c WHERE c.id = $1`,
      [clienteId]
    );
    if (!cliente) return { cliente: null, mensajes: [] };
    await q("UPDATE chat_mensajes SET leido_en = now() WHERE cliente_id = $1 AND autor = 'cliente' AND leido_en IS NULL", [clienteId]);
    const mensajes = await q(`SELECT ${COLS} FROM chat_mensajes m WHERE m.cliente_id = $1 AND m.id > $2 ORDER BY m.id LIMIT 500`, [
      clienteId, idDe(c.req.query("desde")),
    ]);
    return { cliente, mensajes };
  })
);

rutasChat.post("/admin/responder", bodyLimit({ maxSize: 16 * 1024 }), (c) =>
  responder(c, "responder", async () => {
    const yo = await requireAdmin();
    const b = await json(c);
    const clienteId = idDe(b.cliente_id);
    const t = texto(b.texto);
    if (!t) return { ok: false, error: "Escribí la respuesta." };
    if (t.length > MAX_TEXTO) return { ok: false, error: `El mensaje es muy largo (máximo ${MAX_TEXTO} caracteres).` };
    if (!(await q1("SELECT 1 FROM clientes WHERE id = $1", [clienteId]))) return { ok: false, error: "Ese cliente no existe." };
    // Al responder, lo que mandó el cliente queda leído.
    await q("UPDATE chat_mensajes SET leido_en = now() WHERE cliente_id = $1 AND autor = 'cliente' AND leido_en IS NULL", [clienteId]);
    const m = await q1(
      `INSERT INTO chat_mensajes (cliente_id, autor, autor_nombre, texto) VALUES ($1, 'equipo', $2, $3)
       RETURNING id, autor, autor_nombre, texto, creado, FALSE AS leido`,
      [clienteId, yo.nombre, t]
    );
    return { ok: true, mensaje: m };
  })
);

/** Para el aviso del panel: cuántas conversaciones esperan respuesta y cuál fue el último mensaje sin leer. */
rutasChat.get("/admin/nuevos", (c) =>
  responder(c, "nuevos", async () => {
    await requireAdmin();
    const r = await q1(
      `SELECT COUNT(DISTINCT m.cliente_id)::int AS conversaciones, MAX(m.id)::int AS ultimo_id
       FROM chat_mensajes m WHERE m.autor = 'cliente' AND m.leido_en IS NULL`
    );
    const ultimo = r!.ultimo_id
      ? await q1(`SELECT m.cliente_id, m.texto, cl.nombre FROM chat_mensajes m JOIN clientes cl ON cl.id = m.cliente_id WHERE m.id = $1`, [r!.ultimo_id])
      : null;
    return { conversaciones: r!.conversaciones, ultimoId: r!.ultimo_id ?? 0, ultimo };
  })
);

/** Buscar un cliente para empezar una conversación (nombre, DNI o teléfono). */
rutasChat.get("/admin/buscar", (c) =>
  responder(c, "buscar", async () => {
    await requireAdmin();
    const b = String(c.req.query("q") ?? "").trim().slice(0, 60);
    if (b.length < 2) return { clientes: [] };
    const like = `%${b.replace(/[\\%_]/g, (x) => "\\" + x)}%`;
    const clientes = await q(
      `SELECT id, nombre, documento FROM clientes WHERE activo AND (nombre ILIKE $1 OR documento ILIKE $1 OR telefono ILIKE $1) ORDER BY nombre LIMIT 10`,
      [like]
    );
    return { clientes };
  })
);
