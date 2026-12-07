"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { sortear } from "@/lib/sorteo/acciones";
import type { ResultadoSorteo } from "@/lib/sorteo/comun";
import { Escenario, botonPrincipal, botonSecundario, botonTexto, girarHasta, useSonido, vibrar, type Fase } from "./Escenario";

/**
 * Sorteo de la moto en vivo: el servidor elige al azar (y lo guarda) apenas se toca el botón; la pantalla hace la animación
 * y recién después muestra el resultado. Con "Probar" se ve todo igual pero no se guarda nada.
 */
export function Sorteador({ sorteo, elegibles, dobles, muestra }: { sorteo: { id: number; titulo: string; premio: string }; elegibles: number; dobles: number; muestra: string[] }) {
  const router = useRouter();
  const sonido = useSonido();
  const [fase, setFase] = useState<Fase>("listo");
  const [visible, setVisible] = useState("BS-····");
  const [resultado, setResultado] = useState<ResultadoSorteo | null>(null);
  const [error, setError] = useState("");
  const [clave, setClave] = useState(0);
  const girando = fase === "girando";

  async function girar(tipo: "ganador" | "suplente", prueba: boolean) {
    if (girando) return;
    sonido.preparar();
    const que = tipo === "ganador" ? "el GANADOR" : "un SUPLENTE";
    if (!prueba && !window.confirm(`Se va a sortear ${que} de «${sorteo.titulo}» entre ${elegibles} participantes (${dobles} con doble chance).\n\nQueda registrado y no se puede deshacer. ¿Seguimos?`)) return;
    setFase("girando");
    setResultado(null);
    setError("");

    const fd = new FormData();
    fd.set("sorteo_id", String(sorteo.id));
    fd.set("tipo", tipo);
    if (prueba) fd.set("prueba", "1");
    const pedido = sortear(fd).catch((): ResultadoSorteo => ({ ok: false, error: "No se pudo conectar con el servidor. Probá de nuevo." }));
    const r = await girarHasta({ pedido, lista: muestra, mostrar: setVisible, tic: sonido.tic });
    if (!r.ok || !r.ganador) {
      setFase("error");
      setVisible("BS-····");
      setError(r.error ?? "No se pudo sortear.");
      return;
    }
    setVisible(r.ganador.codigo);
    setResultado(r);
    setClave((c) => c + 1);
    setFase("resultado");
    sonido.fanfarria();
    vibrar([90, 50, 90, 50, 250]);
    if (!r.prueba) router.refresh(); // actualiza el historial y la cantidad de participantes (después de mostrar el resultado)
  }

  // Con el resultado a la vista se muestra entre cuántos se sorteó (la cantidad actual ya descuenta al que salió).
  const pasado = fase === "resultado" && !!resultado?.elegibles;
  const n = pasado ? resultado!.elegibles! : elegibles;
  const verbo = n === 1 ? (pasado ? "Participó" : "Participa") : pasado ? "Participaron" : "Participan";
  const g = resultado?.ganador;

  return (
    <Escenario
      etiqueta="Sorteo de la moto · en vivo"
      titulo={sorteo.titulo}
      premio={sorteo.premio}
      info={<>{verbo} <strong className="text-white">{n.toLocaleString("es-AR")}</strong> {n === 1 ? "persona" : "personas"}{!pasado && dobles > 0 && <> · <strong className="text-white">{dobles.toLocaleString("es-AR")}</strong> con doble chance</>}</>}
      visible={visible}
      fase={fase}
      festejo={!resultado?.prueba}
      clave={clave}
      sonido={sonido}
      botones={
        <>
          <button type="button" disabled={girando || elegibles === 0} onClick={() => girar("ganador", false)} className={botonPrincipal}>Sortear ganador</button>
          <button type="button" disabled={girando || elegibles === 0} onClick={() => girar("suplente", false)} className={botonSecundario}>Sacar suplente</button>
          <button type="button" disabled={girando || elegibles === 0} onClick={() => girar("ganador", true)} className={botonTexto}>Probar (no se guarda)</button>
        </>
      }
    >
      {fase === "resultado" && g && (
        <div key={clave} className="bz-anim mt-6" style={{ animation: "bz-entrar .6s ease-out both" }}>
          <p className="font-head text-xl font-extrabold uppercase tracking-[0.25em] text-sun-400 sm:text-2xl">{resultado?.tipo === "suplente" ? "Suplente" : "¡Ganador!"}</p>
          <p className="mt-2 font-head text-3xl font-extrabold sm:text-5xl">{g.nombre}</p>
          <p className="mt-1 text-lg text-sky-100">{[g.localidad, g.wa_oculto].filter(Boolean).join(" · ")}</p>
          {resultado?.prueba && <p className="mx-auto mt-4 w-fit rounded-full bg-amber-300 px-4 py-1.5 text-sm font-bold text-amber-950">PRUEBA: no se guardó</p>}
        </div>
      )}
      {girando && <p className="mt-6 text-lg font-semibold text-sky-100">Sorteando…</p>}
      {fase === "error" && <p role="alert" className="mx-auto mt-6 max-w-md rounded-xl bg-red-50 px-4 py-3 font-semibold text-red-900">{error}</p>}
      {elegibles === 0 && !girando && <p className="mt-4 text-sm text-sky-200">No quedan participantes sin sortear{fase === "resultado" ? "." : ": todavía no se anotó nadie."}</p>}
    </Escenario>
  );
}
