import React from "react";
import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, continueRender, delayRender, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { FPS } from "./marca";

// ---------------------------------------------------------------------------
// JORNADA: resumen de un día de la escuela con las fotos/videos de los profes.
// Intro con el día, momentos (etiqueta + 1 a 3 tomas cada uno) y placa final.
// Las tomas van en public/clips/ (no se suben al repo: son fotos de chicos).
// ---------------------------------------------------------------------------
export type Momento = { etiqueta: string; tomas: string[] };
export type GuionJornada = {
  ceja: string; // "DÍA 1"
  titulo: string; // "Escuela de Verano" (| = salto de línea)
  fecha: string;
  portada: string; // toma de fondo de la intro
  momentos: Momento[];
  cierre: string; // "¡ASÍ ARRANCAMOS!" (| = salto)
  firma: string;
  remate?: string;
  musica?: string | null;
  porToma?: number; // segundos por toma (por defecto 1.5)
  // Arranque alternativo: "rafaga" = pregunta + fotos a toda velocidad + el día que cae de golpe.
  inicio?: "clasico" | "rafaga";
  pregunta?: string; // "¿Qué hicieron|hoy?" (| = salto)
  rafaga?: string[]; // tomas para la ráfaga (6 a 10)
};

const C = { azul: "#1E7BC8", marino: "#16306A", amarillo: "#F2CA11", blanco: "#FFFFFF" };
const T_INTRO = 2.4, T_FINAL = 3.4;
const cuadrosToma = (g: GuionJornada) => Math.round((g.porToma ?? 1.5) * FPS);
const CUADROS_RAFAGA = 5, PREG = 24, GOLPE = 40;
const cuadrosIntro = (g: GuionJornada) =>
  g.inicio === "rafaga" ? PREG + (g.rafaga?.length ?? 0) * CUADROS_RAFAGA + GOLPE : Math.round(T_INTRO * FPS);
export const duracionJornada = (g: GuionJornada) =>
  cuadrosIntro(g) + Math.round(T_FINAL * FPS) + g.momentos.reduce((t, m) => t + m.tomas.length, 0) * cuadrosToma(g);

if (typeof document !== "undefined") {
  const h = delayRender("fuentes-jornada");
  Promise.all([
    new FontFace("ArchivoBlack9", `url(${staticFile("fuentes/archivo-900.woff2")})`, { weight: "900" }),
    new FontFace("Lilita", `url(${staticFile("fuentes/lilita-one.woff2")})`),
  ].map((f) => f.load()))
    .then((fs) => { fs.forEach((f) => document.fonts.add(f)); continueRender(h); })
    .catch(() => continueRender(h));
}

const borde = (px: number, c = C.marino) => ({ WebkitTextStroke: `${px}px ${c}`, paintOrder: "stroke fill" as const, textShadow: `0 ${px}px 0 ${c}` });
const LIL = { fontFamily: "Lilita, sans-serif" };
const lineas = (s: string) => s.split("|").map((l, i) => <div key={i}>{l}</div>);

// Una foto o video a pantalla completa, con zoom suave hacia un lado.
const Toma: React.FC<{ src: string; dur: number; i: number }> = ({ src, dur, i }) => {
  const frame = useCurrentFrame();
  const z = interpolate(frame, [0, dur], i % 2 ? [1.14, 1.02] : [1.02, 1.14]);
  const x = interpolate(frame, [0, dur], i % 3 === 0 ? [-20, 20] : [15, -15]);
  const flash = interpolate(frame, [0, 4], [0.55, 0], { extrapolateRight: "clamp" });
  const esVideo = /\.(mp4|mov|webm)$/i.test(src);
  const estilo: React.CSSProperties = { width: "100%", height: "100%", objectFit: "cover", transform: `scale(${z}) translateX(${x}px)` };
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {esVideo ? <OffthreadVideo src={staticFile(`clips/${src}`)} muted style={estilo} /> : <Img src={staticFile(`clips/${src}`)} style={estilo} />}
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.25) 0%, rgba(0,0,0,0) 25%, rgba(0,0,0,0) 65%, rgba(0,0,0,0.55) 100%)" }} />
      <AbsoluteFill style={{ background: "white", opacity: flash }} />
    </AbsoluteFill>
  );
};

// Etiqueta del momento: cartel amarillo que entra con rebote.
const Etiqueta: React.FC<{ texto: string; n: number }> = ({ texto, n }) => {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 10, stiffness: 180 } });
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 300 }}>
      <div style={{ transform: `translateY(${interpolate(s, [0, 1], [200, 0])}px) rotate(${n % 2 ? 2 : -2}deg)`, opacity: s,
        background: C.amarillo, color: C.marino, ...LIL, fontSize: 84, padding: "18px 46px 24px", borderRadius: 28,
        border: `8px solid ${C.marino}`, boxShadow: `0 12px 0 ${C.marino}`, textAlign: "center", maxWidth: 900 }}>
        {texto}
      </div>
    </AbsoluteFill>
  );
};

const Intro: React.FC<{ g: GuionJornada }> = ({ g }) => {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const s1 = spring({ frame: frame - 2, fps, config: { damping: 8, stiffness: 200 } });
  const s2 = spring({ frame: frame - 12, fps, config: { damping: 12 } });
  const dur = Math.round(T_INTRO * FPS);
  return (
    <AbsoluteFill>
      <Toma src={g.portada} dur={dur} i={0} />
      <AbsoluteFill style={{ background: `${C.marino}`, opacity: 0.55 }} />
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", textAlign: "center" }}>
        <div style={{ fontFamily: "ArchivoBlack9, sans-serif", fontWeight: 900, fontSize: 230, color: C.amarillo, lineHeight: 1, transform: `scale(${interpolate(s1, [0, 1], [2.6, 1])}) rotate(-4deg)`, opacity: s1, ...borde(10) }}>
          {g.ceja}
        </div>
        <div style={{ ...LIL, fontSize: 104, color: C.blanco, lineHeight: 1.05, marginTop: 30, transform: `translateY(${interpolate(s2, [0, 1], [80, 0])}px)`, opacity: s2, ...borde(8) }}>
          {lineas(g.titulo)}
        </div>
        <div style={{ ...LIL, fontSize: 54, color: C.blanco, marginTop: 26, opacity: s2, background: C.azul, padding: "8px 30px 12px", borderRadius: 999 }}>{g.fecha}</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// Arranque "rafaga": pregunta sobre fondo azul, fotos que pasan a toda velocidad
// (la pregunta queda arriba) y al final el día cae como un sello con sacudón.
const IntroRafaga: React.FC<{ g: GuionJornada }> = ({ g }) => {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const fotos = g.rafaga ?? [];
  const finRafaga = PREG + fotos.length * CUADROS_RAFAGA;
  const sp = spring({ frame, fps, config: { damping: 9, stiffness: 220 } });
  const idx = Math.min(fotos.length - 1, Math.floor((frame - PREG) / CUADROS_RAFAGA));
  const fg = frame - finRafaga;
  const sg = spring({ frame: fg, fps, config: { damping: 7, stiffness: 260 } });
  const sacudon = fg >= 0 && fg < 10 ? Math.sin(fg * 2.6) * (10 - fg) * 3 : 0;
  const sf = spring({ frame: fg - 10, fps, config: { damping: 12 } });
  return (
    <AbsoluteFill style={{ background: C.marino, transform: `translate(${sacudon}px, ${sacudon * 0.6}px)` }}>
      {frame >= PREG && fotos.length ? (
        <AbsoluteFill>
          <Img src={staticFile(`clips/${fotos[Math.max(0, idx)]}`)} style={{ width: "100%", height: "100%", objectFit: "cover",
            transform: `scale(${1.08 + ((frame - PREG) % CUADROS_RAFAGA) * 0.015}) rotate(${idx % 2 ? 1.5 : -1.5}deg)` }} />
          <AbsoluteFill style={{ background: "white", opacity: interpolate((frame - PREG) % CUADROS_RAFAGA, [0, 2], [0.35, 0], { extrapolateRight: "clamp" }) }} />
          <AbsoluteFill style={{ background: C.marino, opacity: fg >= 0 ? 0.6 : 0.15 }} />
        </AbsoluteFill>
      ) : null}
      <AbsoluteFill style={{ justifyContent: fg >= 0 ? "flex-start" : "center", alignItems: "center", textAlign: "center", paddingTop: fg >= 0 ? 230 : 0 }}>
        <div style={{ ...LIL, fontSize: fg >= 0 ? 90 : 150, lineHeight: 1.02, color: C.blanco, transform: `scale(${interpolate(sp, [0, 1], [0.2, 1])}) rotate(-3deg)`, ...borde(9) }}>
          {lineas(g.pregunta ?? "¿Qué hicieron|hoy?")}
        </div>
      </AbsoluteFill>
      {fg >= 0 ? (
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", textAlign: "center", paddingTop: 220 }}>
          <div style={{ fontFamily: "ArchivoBlack9, sans-serif", fontWeight: 900, fontSize: 250, color: C.amarillo, lineHeight: 1,
            transform: `scale(${interpolate(sg, [0, 1], [3.2, 1])}) rotate(-6deg)`, opacity: Math.min(1, sg * 1.5), ...borde(11) }}>
            {g.ceja}
          </div>
          <div style={{ ...LIL, fontSize: 56, color: C.blanco, marginTop: 34, opacity: sf, transform: `translateY(${interpolate(sf, [0, 1], [60, 0])}px)`,
            background: C.azul, padding: "8px 34px 12px", borderRadius: 999 }}>{g.fecha}</div>
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};

const Final: React.FC<{ g: GuionJornada }> = ({ g }) => {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const s1 = spring({ frame, fps, config: { damping: 9, stiffness: 170 } });
  const s2 = spring({ frame: frame - 14, fps, config: { damping: 12 } });
  const s3 = spring({ frame: frame - 26, fps, config: { damping: 12 } });
  return (
    <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 40%, ${C.azul} 0%, ${C.marino} 75%)`, justifyContent: "center", alignItems: "center", textAlign: "center" }}>
      <AbsoluteFill style={{ background: `repeating-conic-gradient(from ${frame}deg at 50% 40%, rgba(242,202,17,0.10) 0deg 10deg, transparent 10deg 20deg)` }} />
      <div style={{ ...LIL, fontSize: 132, lineHeight: 1.02, color: C.amarillo, transform: `scale(${interpolate(s1, [0, 1], [0.3, 1])})`, opacity: s1, ...borde(9, "#0B1B40") }}>
        {lineas(g.cierre)}
      </div>
      <div style={{ ...LIL, fontSize: 62, color: C.blanco, marginTop: 50, opacity: s2, transform: `translateY(${interpolate(s2, [0, 1], [60, 0])}px)` }}>
        {lineas(g.firma)}
      </div>
      {g.remate ? (
        <div style={{ ...LIL, fontSize: 58, color: C.marino, background: C.amarillo, marginTop: 56, padding: "14px 40px 20px", borderRadius: 999, opacity: s3, transform: `scale(${interpolate(s3, [0, 1], [0.6, 1])})` }}>
          {g.remate}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

export const Jornada: React.FC<GuionJornada> = (g) => {
  const ct = cuadrosToma(g);
  const intro = cuadrosIntro(g);
  const total = duracionJornada(g);
  let t = intro, k = 0;
  const bloques: React.ReactNode[] = [];
  g.momentos.forEach((m, mi) => {
    const inicio = t;
    m.tomas.forEach((src) => {
      bloques.push(<Sequence key={`t${k}`} from={t} durationInFrames={ct}><Toma src={src} dur={ct} i={k} /></Sequence>);
      t += ct; k++;
    });
    bloques.push(<Sequence key={`e${mi}`} from={inicio} durationInFrames={t - inicio}><Etiqueta texto={m.etiqueta} n={mi} /></Sequence>);
  });
  const musica = g.musica === undefined ? "ritmo-entreno.mp3" : g.musica;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Sequence durationInFrames={intro}>{g.inicio === "rafaga" ? <IntroRafaga g={g} /> : <Intro g={g} />}</Sequence>
      {bloques}
      <Sequence from={t}><Final g={g} /></Sequence>
      {musica ? (
        <Audio src={staticFile(`musica/${musica}`)} volume={(f) => interpolate(f, [0, 10, total - 25, total], [0, 0.6, 0.6, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} />
      ) : null}
    </AbsoluteFill>
  );
};
