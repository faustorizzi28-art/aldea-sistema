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
// HISTORIAS DE SEGURIDAD: título, 4 puntos sobre tomas de la escuela (con un
// tilde verde que entra) y un cierre. Pensadas para que la familia se quede
// tranquila. Sin música: se agrega en Instagram.
// ---------------------------------------------------------------------------
export type GuionSeguridad = {
  ceja: string;
  titulo: string;
  cierre: string;
  puntos: { clip: string; texto: string }[];
  intro: number;
  punto: number;
  final: number;
};

export const duracionSeguridad = (g: GuionSeguridad) => Math.round((g.intro + g.punto * g.puntos.length + g.final) * FPS);

const A = { azul: "#1E7BC8", marino: "#16306A", amarillo: "#F2CA11", verde: "#2FB457", verdeOsc: "#1F8F4E", celeste: "#8FD3FF" };

if (typeof document !== "undefined") {
  const h = delayRender("fuentes-seguridad");
  Promise.all([
    new FontFace("ArchivoBlack9", `url(${staticFile("fuentes/archivo-900.woff2")})`, { weight: "900" }),
    new FontFace("Lilita", `url(${staticFile("fuentes/lilita-one.woff2")})`),
  ].map((f) => f.load()))
    .then((fs) => { fs.forEach((f) => document.fonts.add(f)); continueRender(h); })
    .catch(() => continueRender(h));
}

const Escudo: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size * 1.15} viewBox="0 0 100 115">
    <path d="M50 4 L92 18 V55 C92 82 72 102 50 111 C28 102 8 82 8 55 V18 Z" fill={A.verde} stroke={A.marino} strokeWidth={7} strokeLinejoin="round" />
    <path d="M30 57 L45 72 L72 42" fill="none" stroke="white" strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const Logo: React.FC<{ escala?: number }> = ({ escala = 1 }) => (
  <div style={{ display: "inline-block", background: A.verdeOsc, border: `6px solid ${A.marino}`, borderRadius: 22, padding: "8px 26px", boxShadow: `7px 7px 0 ${A.marino}`, transform: `scale(${escala}) rotate(-3deg)` }}>
    <div style={{ fontFamily: "Lilita, sans-serif", fontSize: 54, color: A.amarillo, lineHeight: 0.95 }}>ALDEA</div>
    <div style={{ fontFamily: "Lilita, sans-serif", fontSize: 25, color: "white", letterSpacing: 4 }}>DE VALLE</div>
  </div>
);

const Fondo: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 38%, #46A8EA 0%, ${A.azul} 55%, #165FA3 100%)` }}>
      <AbsoluteFill style={{ background: `repeating-radial-gradient(circle at 50% 38%, rgba(255,255,255,0.07) 0 40px, transparent 40px 80px)`, transform: `scale(${1 + frame * 0.002})` }} />
    </AbsoluteFill>
  );
};

const Titular: React.FC<{ texto: string; tam: number }> = ({ texto, tam }) => (
  <div style={{ fontFamily: "Lilita, sans-serif", fontSize: tam, lineHeight: 0.92, color: "white", WebkitTextStroke: `10px ${A.marino}`, paintOrder: "stroke fill", textShadow: `0 10px 0 ${A.marino}`, textAlign: "center", whiteSpace: "pre-line" }}>{texto}</div>
);

const Intro: React.FC<{ g: GuionSeguridad }> = ({ g }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const a = (k: number) => spring({ frame: frame - k, fps, config: { damping: 12, stiffness: 150 } });
  return (
    <AbsoluteFill>
      <Fondo />
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", gap: 40, flexDirection: "column", padding: 70 }}>
        <div style={{ transform: `scale(${a(0)})` }}><Escudo size={230} /></div>
        <div style={{ fontFamily: "ArchivoBlack9, sans-serif", fontWeight: 900, fontSize: 40, letterSpacing: 6, color: A.amarillo, opacity: a(6), textAlign: "center" }}>{g.ceja}</div>
        <div style={{ transform: `scale(${interpolate(a(10), [0, 1], [0.6, 1])})`, opacity: a(10) }}><Titular texto={g.titulo} tam={150} /></div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Punto: React.FC<{ clip: string; texto: string; n: number; total: number; largo: number }> = ({ clip, texto, n, total, largo }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const entra = spring({ frame: frame - 6, fps, config: { damping: 13, stiffness: 170 } });
  const tilde = spring({ frame: frame - 12, fps, config: { damping: 9, stiffness: 200 } });
  const fundido = interpolate(frame, [0, 7], [0, 1], { extrapolateRight: "clamp" });
  const zoom = interpolate(frame, [0, largo], [1.08, 1.0]);
  return (
    <AbsoluteFill style={{ opacity: fundido }}>
      <AbsoluteFill style={{ transform: `scale(${zoom})` }}>
        <OffthreadVideo src={staticFile(`clips/${clip}`)} muted />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(10,25,60,0.55) 0%, rgba(10,25,60,0) 22%, rgba(10,25,60,0) 50%, rgba(10,25,60,0.85) 100%)" }} />
      {/* arriba: logo y avance */}
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 150 }}>
        <Logo escala={0.85} />
        <div style={{ display: "flex", gap: 14, marginTop: 34 }}>
          {Array.from({ length: total }).map((_, i) => (
            <div key={i} style={{ width: i === n ? 70 : 22, height: 22, borderRadius: 11, background: i <= n ? A.amarillo : "rgba(255,255,255,0.5)", border: `3px solid ${A.marino}` }} />
          ))}
        </div>
      </AbsoluteFill>
      {/* tarjeta */}
      <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 300, paddingLeft: 60, paddingRight: 60 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 30, background: "#FBFBF8", border: `6px solid ${A.marino}`, borderRadius: 36, boxShadow: `10px 10px 0 ${A.marino}`, padding: "32px 38px", transform: `translateY(${(1 - entra) * 260}px) rotate(${(1 - entra) * -4}deg)`, opacity: entra }}>
          <div style={{ flex: "0 0 auto", width: 120, height: 120, borderRadius: 60, background: A.verde, border: `6px solid ${A.marino}`, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${tilde})` }}>
            <svg width={70} height={70} viewBox="0 0 100 100"><path d="M18 52 L40 74 L84 28" fill="none" stroke="white" strokeWidth={16} strokeLinecap="round" strokeLinejoin="round" /></svg>
          </div>
          <div style={{ fontFamily: "ArchivoBlack9, sans-serif", fontWeight: 900, fontSize: 54, lineHeight: 1.12, color: A.marino }}>{texto}</div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Cierre: React.FC<{ g: GuionSeguridad }> = ({ g }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const a = (k: number) => spring({ frame: frame - k, fps, config: { damping: 12, stiffness: 150 } });
  const fundido = interpolate(frame, [0, 7], [0, 1], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ opacity: fundido }}>
      <Fondo />
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", flexDirection: "column", gap: 44, padding: 60 }}>
        <div style={{ transform: `scale(${a(0)})` }}><Logo escala={1.4} /></div>
        <div style={{ transform: `scale(${interpolate(a(6), [0, 1], [0.6, 1])})`, opacity: a(6) }}><Titular texto={g.cierre} tam={118} /></div>
        <div style={{ opacity: a(16), transform: `translateY(${(1 - a(16)) * 40}px)`, background: A.amarillo, color: A.marino, fontFamily: "Lilita, sans-serif", fontSize: 58, padding: "14px 40px", borderRadius: 999, border: `6px solid ${A.marino}`, boxShadow: `8px 8px 0 ${A.marino}` }}>Escuela de Verano · 14/12</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const Seguridad: React.FC<GuionSeguridad> = (g) => {
  const fI = Math.round(g.intro * FPS);
  const fP = Math.round(g.punto * FPS);
  const fF = Math.round(g.final * FPS);
  return (
    <AbsoluteFill style={{ backgroundColor: A.marino }}>
      <Sequence durationInFrames={fI}>
        <Intro g={g} />
        <Audio src={staticFile("sonidos/pop.mp3")} volume={0.5} />
      </Sequence>
      {g.puntos.map((p, i) => (
        <Sequence key={i} from={fI + i * fP} durationInFrames={fP}>
          <Punto clip={p.clip} texto={p.texto} n={i} total={g.puntos.length} largo={fP} />
          <Sequence from={10}><Audio src={staticFile("sonidos/pop.mp3")} volume={0.45} /></Sequence>
        </Sequence>
      ))}
      <Sequence from={fI + g.puntos.length * fP} durationInFrames={fF}>
        <Cierre g={g} />
        <Audio src={staticFile("sonidos/pop.mp3")} volume={0.5} />
      </Sequence>
    </AbsoluteFill>
  );
};
