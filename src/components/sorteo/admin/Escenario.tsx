"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

/**
 * Escenario de los sorteos en vivo (semanal y de la moto): marquesina de focos que corren, reflectores, visor con los
 * códigos girando, destello y papelitos al salir el ganador, sonido y vibración (en el celular). Pantalla completa.
 * Quien lo usa decide qué se sortea; acá solo está el "show".
 */

export type Fase = "listo" | "girando" | "resultado" | "error";
export const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const sinMovimiento = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ───── Sonido (generado en el navegador, sin archivos) ─────
const CLAVE_SONIDO = "bz-sorteo-sonido";

export function useSonido() {
  const [activo, setActivo] = useState(true);
  const encendido = useRef(true);
  const ctx = useRef<AudioContext | null>(null);

  useEffect(() => {
    const v = localStorage.getItem(CLAVE_SONIDO) !== "0";
    encendido.current = v;
    setActivo(v);
  }, []);

  const tono = (frecuencia: number, duracion: number, tipo: OscillatorType, volumen: number, demora = 0) => {
    const c = ctx.current;
    if (!c || !encendido.current) return;
    const t = c.currentTime + demora;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = tipo;
    o.frequency.setValueAtTime(frecuencia, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volumen, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duracion);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + duracion + 0.05);
  };

  return {
    activo,
    cambiar() {
      encendido.current = !encendido.current;
      setActivo(encendido.current);
      localStorage.setItem(CLAVE_SONIDO, encendido.current ? "1" : "0");
    },
    /** Hay que llamarlo en el toque del botón: los celulares solo dejan sonar después de un toque. */
    preparar() {
      if (!encendido.current) return;
      try {
        const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AC) ctx.current ??= new AC();
        void ctx.current?.resume();
      } catch {
        /* sin sonido */
      }
    },
    tic: () => tono(650 + Math.random() * 450, 0.045, "square", 0.035),
    fanfarria() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tono(f, 0.2, "triangle", 0.14, i * 0.12));
      [523.25, 659.25, 783.99, 1046.5].forEach((f) => tono(f, 1.1, "triangle", 0.07, 0.55));
    },
  };
}

export const vibrar = (patron: number[]) => {
  try {
    navigator.vibrate?.(patron);
  } catch {
    /* no todos los celulares vibran */
  }
};

/**
 * Hace girar los códigos en el visor mientras se espera el resultado (como mínimo `minimo` ms) y después los frena de a poco.
 * Devuelve el resultado del pedido; quien llama pone el código final.
 */
export async function girarHasta<T>(o: {
  pedido: Promise<T>;
  lista: string[];
  mostrar: (v: string) => void;
  tic: () => void;
  minimo?: number;
  frenado?: number[];
}): Promise<T> {
  const lista = o.lista.length ? o.lista : ["BS-····"];
  if (sinMovimiento()) {
    o.mostrar("…");
    return o.pedido;
  }
  let i = Math.floor(Math.random() * lista.length);
  const inicio = performance.now();
  const intervalo = setInterval(() => {
    o.mostrar(lista[i++ % lista.length]);
    o.tic();
  }, 70);
  try {
    const r = await o.pedido;
    await dormir(Math.max(0, (o.minimo ?? 3400) - (performance.now() - inicio)));
    clearInterval(intervalo);
    for (const ms of o.frenado ?? [90, 120, 160, 210, 270, 340, 430, 540]) {
      o.mostrar(lista[i++ % lista.length]);
      o.tic();
      await dormir(ms);
    }
    return r;
  } finally {
    clearInterval(intervalo);
  }
}

const cuadros = { backgroundImage: "repeating-conic-gradient(#0d1e3a 0 25%, #fff 0 50%)", backgroundSize: "16px 16px" };
const COLORES = ["#ffbf3f", "#2080c8", "#ffffff", "#f5a50f", "#e0464b", "#3fc48a"];

const ESTILOS = `
.bz-escena .bz-foco{position:absolute;width:12px;height:12px;border-radius:9999px;transform:translate(-50%,-50%);background:#ffd36b;animation:bz-titila .9s ease-in-out infinite}
@keyframes bz-titila{0%,100%{opacity:.25;box-shadow:none}50%{opacity:1;box-shadow:0 0 12px 4px rgba(255,191,63,.85)}}
.bz-escena[data-fase=girando] .bz-foco{animation-duration:.3s}
.bz-escena[data-fase=resultado] .bz-foco{animation:bz-destello .45s steps(1) infinite!important;animation-delay:0s!important}
@keyframes bz-destello{0%{opacity:1;background:#fff;box-shadow:0 0 14px 5px rgba(255,255,255,.9)}50%{opacity:1;background:#ffbf3f;box-shadow:0 0 14px 5px rgba(255,191,63,.9)}}
.bz-escena .bz-reflector{position:absolute;top:-10%;width:45%;height:130%;transform-origin:50% 0;clip-path:polygon(46% 0,54% 0,100% 100%,0 100%);filter:blur(3px);animation:bz-barrido 6s ease-in-out infinite alternate}
.bz-escena[data-fase=girando] .bz-reflector{animation-duration:1.1s}
@keyframes bz-barrido{from{transform:rotate(-30deg)}to{transform:rotate(30deg)}}
.bz-escena[data-fase=girando] .bz-visor{animation:bz-latido .5s ease-in-out infinite}
@keyframes bz-latido{0%,100%{transform:scale(1)}50%{transform:scale(1.035)}}
@keyframes bz-flash{0%{opacity:.9}100%{opacity:0}}
@keyframes bz-brillo{0%,100%{opacity:.55}50%{opacity:1}}
@keyframes bz-caer{0%{transform:translateY(-10vh) rotate(0);opacity:1}100%{transform:translateY(110vh) rotate(720deg);opacity:.9}}
@keyframes bz-entrar{0%{transform:scale(.6);opacity:0}70%{transform:scale(1.06);opacity:1}100%{transform:scale(1)}}
@media (prefers-reduced-motion: reduce){.bz-escena *{animation:none!important}.bz-papel,.bz-reflector{display:none}}
`;

/** Focos alrededor del visor: arriba y abajo una fila, a los costados una columna. Se encienden "corriendo" de a tres. */
function Focos() {
  const focos = useMemo(() => {
    const lista: { left: number; top: number }[] = [];
    const ancho = 12;
    const alto = 3;
    for (let i = 0; i < ancho; i++) lista.push({ left: ((i + 0.5) / ancho) * 100, top: 0 });
    for (let j = 0; j < alto; j++) lista.push({ left: 100, top: ((j + 0.5) / alto) * 100 });
    for (let i = ancho - 1; i >= 0; i--) lista.push({ left: ((i + 0.5) / ancho) * 100, top: 100 });
    for (let j = alto - 1; j >= 0; j--) lista.push({ left: 0, top: ((j + 0.5) / alto) * 100 });
    return lista;
  }, []);
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0">
      {focos.map((f, k) => (
        <span key={k} className="bz-foco" style={{ left: `${f.left}%`, top: `${f.top}%`, animationDelay: `${(k % 3) * 0.15}s` }} />
      ))}
    </span>
  );
}

export function Escenario({
  etiqueta,
  titulo,
  premio,
  info,
  visible,
  fase,
  festejo,
  clave,
  sonido,
  children,
  botones,
}: {
  etiqueta: string;
  titulo: string;
  premio?: string;
  info?: ReactNode;
  /** Lo que se ve en el visor (el código que gira o el ganador). */
  visible: string;
  fase: Fase;
  /** Papelitos y destello (no en las pruebas). */
  festejo: boolean;
  /** Cambia en cada ganador revelado: repite el destello y los papelitos. */
  clave: number;
  sonido: ReturnType<typeof useSonido>;
  /** Resultado (debajo del visor). */
  children?: ReactNode;
  botones: ReactNode;
}) {
  const escenario = useRef<HTMLDivElement>(null);
  const [completa, setCompleta] = useState(false);

  useEffect(() => {
    const f = () => setCompleta(document.fullscreenElement === escenario.current);
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);

  // Papelitos para el festejo (posiciones fijas, sin azar en el servidor).
  const papelitos = useMemo(
    () =>
      Array.from({ length: 64 }, (_, i) => ({
        left: (i * 37) % 100,
        delay: (i % 9) * 0.11,
        dur: 2.2 + (i % 5) * 0.25,
        color: COLORES[i % COLORES.length],
        giro: (i * 53) % 360,
        ancho: 6 + (i % 3) * 2,
      })),
    []
  );

  const pantallaCompleta = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void escenario.current?.requestFullscreen?.().catch(() => {});
  };

  const ganador = fase === "resultado";
  return (
    <div ref={escenario} data-fase={fase}
      className={`bz-escena relative isolate overflow-hidden bg-[#071428] text-white ${completa ? "flex h-screen flex-col justify-center overflow-y-auto" : ""}`}>
      <style>{ESTILOS}</style>

      {/* Reflectores que barren el escenario (más rápido mientras gira). */}
      <span aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <span className="bz-reflector" style={{ left: "-8%", background: "linear-gradient(to bottom, rgba(255,191,63,.35), rgba(255,191,63,0) 80%)" }} />
        <span className="bz-reflector" style={{ right: "-8%", background: "linear-gradient(to bottom, rgba(120,190,255,.32), rgba(120,190,255,0) 80%)", animationDirection: "alternate-reverse" }} />
        <span className="absolute inset-x-0 top-1/3 mx-auto h-72 w-72 rounded-full blur-3xl transition-colors duration-700"
          style={{ background: ganador ? "rgba(255,191,63,.45)" : "rgba(32,128,200,.25)", animation: "bz-brillo 2.4s ease-in-out infinite" }} />
      </span>

      <div aria-hidden className="h-4" style={cuadros} />
      <div className={`px-4 text-center ${completa ? "py-6" : "py-7 sm:py-10"}`}>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-sun-400 sm:tracking-[0.3em]">{etiqueta}</p>
        <h2 className={`mt-2 font-head font-extrabold leading-tight ${completa ? "text-5xl" : "text-2xl sm:text-3xl"}`}>{titulo}</h2>
        {premio && <p className={`mt-2 text-sky-100 ${completa ? "text-2xl" : "text-base sm:text-lg"}`}>Premio: <strong className="text-white">{premio}</strong></p>}
        {info && <p className={`mt-1 text-sky-200 ${completa ? "text-xl" : "text-sm"}`}>{info}</p>}

        {/* Visor con la marquesina de focos. */}
        <div className="relative mx-auto mt-7 w-full max-w-md p-3 sm:max-w-lg">
          <Focos />
          <div aria-live="polite"
            className={`bz-visor rounded-2xl border-[5px] px-4 py-5 transition-colors duration-300 sm:px-8 ${ganador ? "border-sun-400 bg-white text-brand-900 shadow-[0_0_40px_rgba(255,191,63,.6)]" : "border-white/80 bg-white/5"}`}>
            <p className={`whitespace-nowrap font-head font-extrabold tabular-nums tracking-wider ${completa ? "text-[min(8rem,12vw)] leading-none" : "text-[clamp(2rem,10vw,4.5rem)] leading-tight"}`}>{visible}</p>
          </div>
        </div>

        {children}

        <div className={`mt-8 flex flex-wrap items-center justify-center gap-3 ${completa ? "opacity-60 hover:opacity-100" : ""}`}>
          {botones}
          <button type="button" onClick={sonido.cambiar} aria-pressed={sonido.activo}
            className="inline-flex min-h-12 items-center justify-center px-4 py-2 text-sm font-semibold text-sky-200 underline underline-offset-4 hover:text-white">
            {sonido.activo ? "Sonido: sí" : "Sonido: no"}
          </button>
          <button type="button" onClick={pantallaCompleta} className="inline-flex min-h-12 items-center justify-center px-4 py-2 text-sm font-semibold text-sky-200 underline underline-offset-4 hover:text-white">
            {completa ? "Salir de pantalla completa" : "Pantalla completa"}
          </button>
        </div>
      </div>
      <div aria-hidden className="h-4" style={cuadros} />

      {ganador && festejo && (
        <div key={clave} aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <span className="absolute inset-0 bg-white" style={{ animation: "bz-flash .7s ease-out both" }} />
          {papelitos.map((p, i) => (
            <span key={i} className="bz-papel absolute top-0 block h-3"
              style={{ left: `${p.left}%`, width: p.ancho, background: p.color, transform: `rotate(${p.giro}deg)`, animation: `bz-caer ${p.dur}s ${p.delay}s ease-in both` }} />
          ))}
        </div>
      )}
    </div>
  );
}

export const botonPrincipal = "inline-flex min-h-14 items-center justify-center bg-sun-400 px-7 py-3 text-lg font-extrabold text-brand-900 shadow-[0_0_24px_rgba(255,191,63,.45)] transition hover:bg-sun-500 disabled:opacity-50 disabled:shadow-none";
export const botonSecundario = "inline-flex min-h-14 items-center justify-center border-2 border-white/70 px-6 py-3 text-base font-bold text-white transition hover:bg-white/10 disabled:opacity-50";
export const botonTexto = "inline-flex min-h-12 items-center justify-center px-4 py-2 text-sm font-semibold text-sky-200 underline underline-offset-4 hover:text-white disabled:opacity-50";
