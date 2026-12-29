import React from "react";
import {
  AbsoluteFill,
  Audio,
  OffthreadVideo,
  Sequence,
  continueRender,
  delayRender,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { FPS } from "./marca";

// ---------------------------------------------------------------------------
// VIDEO DE TENSIÓN: latidos de corazón y línea de monitor que se aceleran,
// cortes de 1-2 s de cada toma, color que va "despertando", plano (pitido)
// y golpe final con la placa de la Escuela de Verano.
// Lleva solo los latidos: la música de tensión se agrega en Instagram/CapCut.
// ---------------------------------------------------------------------------
export type Toma = { clip: string; inicio: number; fin: number; palabra: string; tipo: string };
export type GuionTension = {
  segundos: number;
  intro: number;
  tomas: Toma[];
  latidos: number[];
  plano: number;
  revela: number;
  audio: string;
};

export const duracionTension = (g: GuionTension) => Math.round(g.segundos * FPS);

const A = { azul: "#1E7BC8", marino: "#16306A", amarillo: "#F2CA11", coral: "#FF6B5B", verde: "#1F8F4E", rojo: "#FF2D3D" };

if (typeof document !== "undefined") {
  const h = delayRender("fuentes-tension");
  Promise.all([
    new FontFace("ArchivoBlack9", `url(${staticFile("fuentes/archivo-900.woff2")})`, { weight: "900" }),
    new FontFace("Lilita", `url(${staticFile("fuentes/lilita-one.woff2")})`),
  ].map((f) => f.load()))
    .then((fs) => { fs.forEach((f) => document.fonts.add(f)); continueRender(h); })
    .catch(() => continueRender(h));
}

// Forma de un latido de monitor (onda P-QRS-T) en función de la distancia al latido, en segundos
const onda = (dt: number) => {
  const g = (c: number, w: number, h: number) => h * Math.exp(-((dt - c) ** 2) / (2 * w * w));
  return g(-0.08, 0.02, 0.12) + g(-0.015, 0.006, -0.18) + g(0, 0.008, 1) + g(0.02, 0.008, -0.35) + g(0.14, 0.035, 0.22);
};

const LineaMonitor: React.FC<{ g: GuionTension; y: number; alto: number }> = ({ g, y, alto }) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const plano = t >= g.plano;
  const VEL = 420; // px por segundo
  const cabeza = 860;
  const pts: string[] = [];
  for (let x = 0; x <= cabeza; x += 4) {
    const tx = t - (cabeza - x) / VEL;
    let v = 0;
    if (tx < g.plano) for (const b of g.latidos) { const d = tx - b; if (Math.abs(d) < 0.3) v += onda(d); }
    pts.push(`${x},${(y - v * alto).toFixed(1)}`);
  }
  const ultimo = g.latidos.filter((b) => b <= t).pop() ?? -9;
  const brillo = plano ? 1 : interpolate(t - ultimo, [0, 0.25], [1, 0.55], { extrapolateRight: "clamp" });
  const color = plano ? A.rojo : "#3CFF7A";
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <polyline points={pts.join(" ")} fill="none" stroke={color} strokeWidth={14} strokeOpacity={0.25 * brillo} strokeLinejoin="round" />
        <polyline points={pts.join(" ")} fill="none" stroke={color} strokeWidth={5} strokeOpacity={brillo} strokeLinejoin="round" />
        <circle cx={cabeza} cy={pts[pts.length - 1].split(",")[1]} r={10} fill="white" opacity={brillo} />
      </svg>
    </AbsoluteFill>
  );
};

// Efecto de corte (d = cuadros desde el corte)
const efecto = (tipo: string, d: number): { estilo: React.CSSProperties; capa?: React.ReactNode } => {
  const R = 6;
  if (Math.abs(d) > R) return { estilo: {} };
  const x = 1 - Math.abs(d) / R;
  const lado = d < 0 ? -1 : 1;
  if (tipo === "zoom") return { estilo: { transform: `scale(${1 + x * 0.5})`, filter: `blur(${x * 12}px)` } };
  if (tipo === "barrido") return { estilo: { transform: `translateY(${lado * -x * 60}%)`, filter: `blur(${x * 24}px)` } };
  if (tipo === "giro") return { estilo: { transform: `rotate(${lado * x * 20}deg) scale(${1 + x * 0.55})`, filter: `blur(${x * 9}px)` } };
  if (tipo === "glitch") {
    const j = Math.sin(d * 12.9) * 50 * x;
    return {
      estilo: { transform: `translateX(${j}px) skewX(${x * 10 * Math.sign(j || 1)}deg)`, filter: `contrast(${1 + x}) hue-rotate(${x * 120}deg)` },
      capa: (
        <AbsoluteFill style={{ opacity: x * 0.8, mixBlendMode: "screen" }}>
          {[0.2, 0.44, 0.66, 0.85].map((yy, i) => (
            <div key={i} style={{ position: "absolute", left: 0, right: 0, top: `${(yy * 100 + d * 4) % 100}%`, height: 22 + i * 12, background: [A.rojo, "#00E5FF", A.amarillo, "#3CFF7A"][i], transform: `translateX(${(i % 2 ? 1 : -1) * j * 3}px)` }} />
          ))}
        </AbsoluteFill>
      ),
    };
  }
  // destello
  return { estilo: { transform: `scale(${1 + x * 0.2})` }, capa: <AbsoluteFill style={{ background: "white", opacity: d >= 0 ? x * 0.9 : 0 }} /> };
};

const Palabra: React.FC<{ texto: string; largo: number }> = ({ texto, largo }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 11, stiffness: 220 } });
  const sale = interpolate(frame, [largo - 5, largo], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
      <div style={{ fontFamily: "ArchivoBlack9, sans-serif", fontWeight: 900, fontSize: texto.length > 6 ? 150 : 190, color: "white", letterSpacing: 6, transform: `scale(${interpolate(s, [0, 1], [2.2, 1])})`, opacity: sale * s, textShadow: "0 0 40px rgba(0,0,0,0.8), 0 8px 0 rgba(0,0,0,0.6)" }}>
        {texto}
      </div>
    </AbsoluteFill>
  );
};

const Placa: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const golpe = spring({ frame, fps, config: { damping: 9, stiffness: 170 } });
  const temblor = frame < 16 ? Math.sin(frame * 2.3) * (16 - frame) * 2 : 0;
  const flash = interpolate(frame, [0, 8], [1, 0], { extrapolateRight: "clamp" });
  const giro = frame * 0.7;
  const aparece = (k: number) => spring({ frame: frame - k, fps, config: { damping: 12 } });
  return (
    <AbsoluteFill style={{ background: A.coral, overflow: "hidden" }}>
      <AbsoluteFill style={{ background: `repeating-conic-gradient(from ${giro}deg at 50% 44%, ${A.amarillo} 0deg 9deg, ${A.coral} 9deg 24deg)` }} />
      <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 44%, rgba(255,255,255,0.4) 0%, rgba(255,255,255,0) 45%)" }} />
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", transform: `translate(${temblor}px, ${-temblor * 0.6}px)` }}>
        <div style={{ transform: `scale(${interpolate(golpe, [0, 1], [3, 1])}) rotate(-3deg)`, textAlign: "center" }}>
          <div style={{ display: "inline-block", background: A.verde, border: `7px solid ${A.marino}`, borderRadius: 24, padding: "10px 30px", boxShadow: `8px 8px 0 ${A.marino}`, marginBottom: 30 }}>
            <div style={{ fontFamily: "Lilita, sans-serif", fontSize: 64, color: A.amarillo, lineHeight: 0.95 }}>ALDEA</div>
            <div style={{ fontFamily: "Lilita, sans-serif", fontSize: 30, color: "white", letterSpacing: 4 }}>DE VALLE</div>
          </div>
          <div style={{ fontFamily: "Lilita, sans-serif", fontSize: 150, lineHeight: 0.88, color: "white", WebkitTextStroke: `12px ${A.marino}`, paintOrder: "stroke fill", textShadow: `0 14px 0 ${A.marino}` }}>ESCUELA<br />DE VERANO</div>
          <div style={{ marginTop: 34, fontFamily: "Lilita, sans-serif", fontSize: 230, lineHeight: 0.9, color: A.amarillo, WebkitTextStroke: `12px ${A.marino}`, paintOrder: "stroke fill", textShadow: `0 14px 0 ${A.marino}`, transform: `scale(${aparece(10)})` }}>14·12</div>
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 200 }}>
        <div style={{ background: A.marino, color: "white", fontFamily: "ArchivoBlack9, sans-serif", fontWeight: 900, fontSize: 50, padding: "16px 40px", borderRadius: 999, border: "6px solid white", opacity: aparece(22), transform: `translateY(${(1 - aparece(22)) * 60}px) scale(${1 + 0.035 * Math.sin(frame / 4)})` }}>INSCRIPCIONES ABIERTAS</div>
      </AbsoluteFill>
      <AbsoluteFill style={{ backgroundColor: "white", opacity: flash }} />
    </AbsoluteFill>
  );
};

export const Tension: React.FC<GuionTension> = (g) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const fPlano = Math.round(g.plano * FPS);
  const fRevela = Math.round(g.revela * FPS);
  // corte más cercano para el efecto
  const cortes = g.tomas.map((tm, i) => ({ f: Math.round(tm.inicio * FPS), tipo: tm.tipo, i }));
  const cerca = cortes.map((c) => ({ ...c, d: frame - c.f })).sort((a, b) => Math.abs(a.d) - Math.abs(b.d))[0];
  const fx = cerca && cerca.i > 0 && frame < fPlano ? efecto(cerca.tipo, cerca.d) : { estilo: {} as React.CSSProperties };
  // pulso de cada latido
  const ultimo = g.latidos.filter((b) => b <= t).pop() ?? -9;
  const pulso = t < g.plano ? Math.exp(-(t - ultimo) * 9) : 0;
  // el color "despierta" a medida que avanza
  const avance = interpolate(t, [g.intro, g.plano], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const grado = `saturate(${0.25 + avance * 0.95}) brightness(${0.62 + avance * 0.4 + pulso * 0.12}) contrast(${1.15 - avance * 0.05})`;
  return (
    <AbsoluteFill style={{ backgroundColor: "black" }}>
      <Audio src={staticFile(`sonidos/${g.audio}`)} />
      {/* intro */}
      <Sequence durationInFrames={Math.round(g.intro * FPS)}>
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
          <div style={{ fontFamily: "ArchivoBlack9, sans-serif", fontWeight: 900, fontSize: 64, color: "white", letterSpacing: 14, opacity: interpolate(frame, [20, 40, 80, 90], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) }}>
            ESTE VERANO...
          </div>
        </AbsoluteFill>
      </Sequence>
      {/* tomas */}
      <AbsoluteFill style={{ ...fx.estilo }}>
        <AbsoluteFill style={{ filter: grado, transform: `scale(${1.02 + pulso * 0.05})` }}>
          {g.tomas.map((tm, i) => {
            const desde = Math.round(tm.inicio * FPS);
            const largo = Math.round(tm.fin * FPS) - desde;
            return (
              <Sequence key={i} from={desde} durationInFrames={largo}>
                <OffthreadVideo src={staticFile(`clips/${tm.clip}`)} muted />
              </Sequence>
            );
          })}
        </AbsoluteFill>
      </AbsoluteFill>
      {fx.capa}
      {/* viñeta roja que late */}
      {t < g.plano && (
        <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 45%, rgba(120,0,10,${0.35 + pulso * 0.45}) 100%)` }} />
      )}
      {/* palabras */}
      {g.tomas.map((tm, i) => {
        if (!tm.palabra) return null;
        const desde = Math.round(tm.inicio * FPS);
        const largo = Math.min(Math.round((tm.fin - tm.inicio) * FPS), 30);
        return (
          <Sequence key={"p" + i} from={desde + 2} durationInFrames={largo}>
            <Palabra texto={tm.palabra} largo={largo} />
          </Sequence>
        );
      })}
      {/* whoosh en algunos cortes */}
      {g.tomas.map((tm, i) =>
        i > 0 && (tm.tipo === "barrido" || tm.tipo === "giro" || tm.tipo === "zoom") ? (
          <Sequence key={"w" + i} from={Math.max(0, Math.round(tm.inicio * FPS) - 6)} durationInFrames={20}>
            <Audio src={staticFile("sonidos/whoosh.mp3")} volume={0.3} />
          </Sequence>
        ) : null,
      )}
      {/* plano: negro con la línea roja */}
      <Sequence from={fPlano} durationInFrames={fRevela - fPlano}>
        <AbsoluteFill style={{ background: "black" }} />
      </Sequence>
      {t < g.revela && <LineaMonitor g={g} y={1560} alto={170} />}
      <Sequence from={fRevela}>
        <Placa />
      </Sequence>
    </AbsoluteFill>
  );
};
