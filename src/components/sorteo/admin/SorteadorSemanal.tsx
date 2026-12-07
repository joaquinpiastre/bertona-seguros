"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { sortearSemanal } from "@/lib/sorteo/acciones";
import type { GanadorSemanal, ResultadoSemanal } from "@/lib/sorteo/comun";
import { Escenario, botonPrincipal, botonTexto, dormir, girarHasta, sinMovimiento, useSonido, vibrar, type Fase } from "./Escenario";

const PUESTO = (n: number) => `${n}°`;

/**
 * Sorteo semanal en vivo, entre todas las personas de la base. El servidor elige a todos los ganadores juntos (y los guarda
 * en el historial) apenas se toca el botón; la pantalla los va revelando de a uno, con su animación.
 */
export function SorteadorSemanal({ personas, yaGanaron, muestra, semana }: { personas: number; yaGanaron: number; muestra: string[]; semana: string }) {
  const router = useRouter();
  const sonido = useSonido();
  const [cantidad, setCantidad] = useState(1);
  const [premio, setPremio] = useState("");
  const [sinRepetir, setSinRepetir] = useState(false);
  const [fase, setFase] = useState<Fase>("listo");
  const [visible, setVisible] = useState("BS-····");
  const [revelados, setRevelados] = useState<GanadorSemanal[]>([]);
  const [resultado, setResultado] = useState<ResultadoSemanal | null>(null);
  const [error, setError] = useState("");
  const [clave, setClave] = useState(0);
  const [ocupado, setOcupado] = useState(false);

  const pozo = sinRepetir ? personas - yaGanaron : personas;
  const n = resultado?.participantes ?? pozo;

  async function girar(prueba: boolean) {
    if (ocupado) return;
    sonido.preparar();
    const ganadoresTxt = cantidad === 1 ? "1 ganador" : `${cantidad} ganadores`;
    if (!prueba && !window.confirm(`Se va a sortear ${ganadoresTxt} entre ${pozo.toLocaleString("es-AR")} personas de la base.\n\nQueda guardado en el historial. Nadie sale de la base: la próxima semana vuelven a participar todos. ¿Seguimos?`)) return;
    setOcupado(true);
    setFase("girando");
    setRevelados([]);
    setResultado(null);
    setError("");

    const fd = new FormData();
    fd.set("cantidad", String(cantidad));
    fd.set("premio", premio);
    if (sinRepetir) fd.set("sin_repetir", "1");
    if (prueba) fd.set("prueba", "1");
    const pedido = sortearSemanal(fd).catch((): ResultadoSemanal => ({ ok: false, error: "No se pudo conectar con el servidor. Probá de nuevo." }));
    const r = await girarHasta({ pedido, lista: muestra, mostrar: setVisible, tic: sonido.tic });
    if (!r.ok || !r.ganadores?.length) {
      setFase("error");
      setVisible("BS-····");
      setError(r.error ?? "No se pudo sortear.");
      setOcupado(false);
      return;
    }
    setResultado(r);
    // Se revelan de a uno, en orden (1°, 2°…), con una vuelta más corta entre cada uno.
    for (const [k, g] of r.ganadores.entries()) {
      if (k > 0) {
        await dormir(sinMovimiento() ? 300 : 2600);
        setFase("girando");
        await girarHasta({ pedido: Promise.resolve(null), lista: muestra, mostrar: setVisible, tic: sonido.tic, minimo: 1600, frenado: [110, 170, 250, 350, 480] });
      }
      setVisible(g.codigo);
      setRevelados((v) => [...v, g]);
      setClave((c) => c + 1);
      setFase("resultado");
      sonido.fanfarria();
      vibrar([90, 50, 90, 50, 250]);
    }
    setOcupado(false);
    if (!r.prueba) router.refresh(); // actualiza el historial (después de mostrar el resultado)
  }

  const ultimo = revelados[revelados.length - 1];
  const varios = (resultado?.ganadores?.length ?? cantidad) > 1;

  return (
    <>
      <fieldset disabled={ocupado} className="mb-4 grid gap-4 border border-line bg-white p-4 sm:grid-cols-[auto_1fr] sm:items-end sm:p-5">
        <legend className="sr-only">Opciones del sorteo</legend>
        <label className="text-sm font-semibold text-brand-900">
          Cantidad de ganadores
          <select value={cantidad} onChange={(e) => setCantidad(Number(e.target.value))}
            className="mt-1 block min-h-12 w-full border border-line bg-white px-3 text-base sm:w-40">
            {Array.from({ length: 10 }, (_, i) => i + 1).map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold text-brand-900">
          Premio de esta semana <span className="font-normal text-ink-soft">(opcional)</span>
          <input value={premio} onChange={(e) => setPremio(e.target.value)} maxLength={200} placeholder="Ej.: Kit de seguridad para el auto"
            className="mt-1 block min-h-12 w-full border border-line bg-white px-3 text-base" />
        </label>
        <label className="flex items-start gap-3 text-sm text-ink sm:col-span-2">
          <input type="checkbox" checked={sinRepetir} onChange={(e) => setSinRepetir(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0" />
          <span>
            <strong className="text-brand-900">No repetir ganadores</strong>: dejar afuera a quien ya ganó un sorteo semanal
            {yaGanaron > 0 ? ` (${yaGanaron.toLocaleString("es-AR")} persona${yaGanaron === 1 ? "" : "s"})` : ""}. Igual siguen guardados en la base.
          </span>
        </label>
      </fieldset>

      <Escenario
        etiqueta="Sorteo semanal · en vivo"
        titulo={resultado?.titulo ?? semana}
        premio={(resultado ? resultado.premio : premio.trim()) || undefined}
        info={<>{resultado ? (n === 1 ? "Participó" : "Participaron") : n === 1 ? "Participa" : "Participan"} <strong className="text-white">{n.toLocaleString("es-AR")}</strong> {n === 1 ? "persona" : "personas"} de la base</>}
        visible={visible}
        fase={fase}
        festejo={!resultado?.prueba}
        clave={clave}
        sonido={sonido}
        botones={
          <>
            <button type="button" disabled={ocupado || pozo === 0} onClick={() => girar(false)} className={botonPrincipal}>
              {cantidad === 1 ? "Sortear ganador de la semana" : `Sortear ${cantidad} ganadores`}
            </button>
            <button type="button" disabled={ocupado || pozo === 0} onClick={() => girar(true)} className={botonTexto}>Probar (no se guarda)</button>
          </>
        }
      >
        {ultimo && fase === "resultado" && (
          <div key={clave} className="mt-6" style={{ animation: "bz-entrar .6s ease-out both" }}>
            <p className="font-head text-xl font-extrabold uppercase tracking-[0.25em] text-sun-400 sm:text-2xl">
              {varios ? `${PUESTO(ultimo.puesto)} ganador` : "¡Ganador de la semana!"}
            </p>
            <p className="mt-2 font-head text-3xl font-extrabold sm:text-5xl">{ultimo.nombre}</p>
            <p className="mt-1 text-lg text-sky-100">{[ultimo.localidad, ultimo.wa_oculto].filter(Boolean).join(" · ")}</p>
          </div>
        )}
        {fase === "girando" && <p className="mt-6 text-lg font-semibold text-sky-100">{revelados.length ? `Sorteando el ${PUESTO(revelados.length + 1)} ganador…` : "Sorteando…"}</p>}
        {varios && revelados.length > 0 && (
          <ol className="mx-auto mt-6 max-w-md space-y-2 text-left">
            {revelados.map((g) => (
              <li key={g.puesto} className="flex items-center gap-3 rounded-xl bg-white/10 px-4 py-2.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sun-400 font-head font-extrabold text-brand-900">{g.puesto}</span>
                <span className="min-w-0">
                  <strong className="block truncate">{g.nombre}</strong>
                  <span className="text-sm text-sky-200">{g.codigo}{g.localidad ? ` · ${g.localidad}` : ""}</span>
                </span>
              </li>
            ))}
          </ol>
        )}
        {resultado?.prueba && !ocupado && <p className="mx-auto mt-4 w-fit rounded-full bg-amber-300 px-4 py-1.5 text-sm font-bold text-amber-950">PRUEBA: no se guardó</p>}
        {fase === "error" && <p role="alert" className="mx-auto mt-6 max-w-md rounded-xl bg-red-50 px-4 py-3 font-semibold text-red-900">{error}</p>}
        {pozo === 0 && !ocupado && (
          <p className="mt-4 text-sm text-sky-200">{personas === 0 ? "Todavía no hay personas en la base de participantes." : "Todas las personas ya ganaron un sorteo semanal: destildá «No repetir ganadores»."}</p>
        )}
      </Escenario>
    </>
  );
}
