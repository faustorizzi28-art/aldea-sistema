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
// CONTADOR: "XX familias ya eligieron Aldea · ¿vos qué estás esperando?"
// Tomas de fondo, número que cuenta, pregunta con golpe y placa final.
// ---------------------------------------------------------------------------
export type GuionContador = { numero: number; texto: string; pregunta: string; fecha: string; clips: string[] };

const SEG = { cuenta: 5.2, pregunta: 3.4, final: 3.6 };
export const duracionContador = () => Math.round((SEG.cuenta + SEG.pregunta + SEG.final) * FPS);

const A = { azul: "#1E7BC8", marino: "#16306A", amarillo: "#F2CA11", coral: "#FF6B5B", verde: "#1F8F4E" };

if (typeof document !== "undefined") {
  const h = delayRender("fuentes-contador");
  Promise.all([
    new FontFace("ArchivoBlack9", `url(${staticFile("fuentes/archivo-900.woff2")})`, { weight: "900" }),
    new FontFace("Lilita", `url(${staticFile("fuentes/lilita-one.woff2")})`),
  ].map((f) => f.load()))
    .then((fs) => { fs.forEach((f) => document.fonts.add(f)); continueRender(h); })
    .catch(() => continueRender(h));
}

const borde = (px: number) => ({ WebkitTextStroke: `${px}px ${A.marino}`, paintOrder: "stroke fill" as const, textShadow: `0 ${px}px 0 ${A.marino}` });

// Fondo de tomas que van cambiando
const Tomas: React.FC<{ clips: string[]; cada: number }> = ({ clips, cada }) => {
  const frame = useCurrentFrame();
  const n = Math.floor(frame / cada);
  const d = frame - n * cada;
  const clip = clips[n % clips.length];
  const flash = interpolate(d, [0, 4], [0.55, 0], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill>
      <Sequence from={n * cada} durationInFrames={cada} key={n}>
        <AbsoluteFill style={{ transform: `scale(${interpolate(d, [0, cada], [1.12, 1.0])})` }}>
          <OffthreadVideo src={staticFile(`clips/${clip}`)} muted />
        </AbsoluteFill>
      </Sequence>
      <AbsoluteFill style={{ background: "white", opacity: n > 0 ? flash : 0 }} />
    </AbsoluteFill>
  );
};

const Cuenta: React.FC<{ g: GuionContador }> = ({ g }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fin = 2.4 * fps;
  const p = interpolate(frame, [10, fin], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const valor = Math.round(g.numero * (1 - Math.pow(1 - p, 3)));
  const llego = frame >= fin;
  const golpe = spring({ frame: frame - fin, fps, config: { damping: 7, stiffness: 220 } });
  const escalaNum = llego ? interpolate(golpe, [0, 1], [1.5, 1]) : 1 + 0.04 * Math.sin(frame);
  const txt = spring({ frame: frame - fin - 6, fps, config: { damping: 12 } });
  const temblor = llego && frame - fin < 12 ? Math.sin(frame * 2.7) * (12 - (frame - fin)) * 2 : 0;
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", transform: `translate(${temblor}px, ${-temblor * 0.5}px)` }}>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontFamily: "ArchivoBlack9, sans-serif", fontWeight: 900, fontSize: 52, color: "white", letterSpacing: 8, opacity: interpolate(frame, [0, 10], [0, 1]), textShadow: "0 4px 18px rgba(0,0,0,0.6)" }}>YA SON</div>
        <div style={{ fontFamily: "Lilita, sans-serif", fontSize: 430, lineHeight: 0.9, color: A.amarillo, ...borde(16), transform: `scale(${escalaNum})` }}>{valor}</div>
        <div style={{ fontFamily: "Lilita, sans-serif", fontSize: 130, lineHeight: 0.95, color: "white", ...borde(10), opacity: txt, transform: `translateY(${(1 - txt) * 60}px)` }}>FAMILIAS</div>
        <div style={{ display: "inline-block", marginTop: 26, background: A.verde, color: "white", fontFamily: "Lilita, sans-serif", fontSize: 62, padding: "10px 34px", borderRadius: 20, border: `6px solid ${A.marino}`, boxShadow: `8px 8px 0 ${A.marino}`, opacity: txt, transform: `scale(${txt}) rotate(-2deg)` }}>{g.texto}</div>
      </div>
    </AbsoluteFill>
  );
};

const Pregunta: React.FC<{ g: GuionContador }> = ({ g }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const [a, b] = g.pregunta.split("|");
  const s1 = spring({ frame, fps, config: { damping: 9, stiffness: 200 } });
  const s2 = spring({ frame: frame - 9, fps, config: { damping: 9, stiffness: 200 } });
  const temblor = frame >= 9 && frame < 21 ? Math.sin(frame * 3.1) * (21 - frame) * 1.8 : 0;
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: 60, transform: `translate(${temblor}px, 0)` }}>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontFamily: "Lilita, sans-serif", fontSize: 150, lineHeight: 0.95, color: "white", ...borde(11), transform: `scale(${interpolate(s1, [0, 1], [2.5, 1])})`, opacity: s1 }}>{a}</div>
        <div style={{ fontFamily: "Lilita, sans-serif", fontSize: 140, lineHeight: 0.95, color: A.amarillo, ...borde(11), transform: `scale(${interpolate(s2, [0, 1], [2.5, 1])}) rotate(-2deg)`, opacity: s2, marginTop: 10 }}>{b}</div>
      </div>
    </AbsoluteFill>
  );
};

const Final: React.FC<{ g: GuionContador }> = ({ g }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const golpe = spring({ frame, fps, config: { damping: 9, stiffness: 170 } });
  const a = (k: number) => spring({ frame: frame - k, fps, config: { damping: 12 } });
  const flash = interpolate(frame, [0, 7], [1, 0], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ background: A.coral, overflow: "hidden" }}>
      <AbsoluteFill style={{ background: `repeating-conic-gradient(from ${frame * 0.7}deg at 50% 42%, ${A.amarillo} 0deg 9deg, ${A.coral} 9deg 24deg)` }} />
      <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 42%, rgba(255,255,255,0.4) 0%, rgba(255,255,255,0) 45%)" }} />
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
        <div style={{ textAlign: "center", transform: `scale(${interpolate(golpe, [0, 1], [2.6, 1])}) rotate(-3deg)` }}>
          <div style={{ display: "inline-block", background: A.verde, border: `7px solid ${A.marino}`, borderRadius: 24, padding: "10px 30px", boxShadow: `8px 8px 0 ${A.marino}`, marginBottom: 30 }}>
            <div style={{ fontFamily: "Lilita, sans-serif", fontSize: 64, color: A.amarillo, lineHeight: 0.95 }}>ALDEA</div>
            <div style={{ fontFamily: "Lilita, sans-serif", fontSize: 30, color: "white", letterSpacing: 4 }}>DE VALLE</div>
          </div>
          <div style={{ fontFamily: "Lilita, sans-serif", fontSize: 140, lineHeight: 0.88, color: "white", ...borde(12) }}>ESCUELA<br />DE VERANO</div>
          <div style={{ display: "inline-block", marginTop: 30, background: A.marino, color: A.amarillo, fontFamily: "Lilita, sans-serif", fontSize: 66, padding: "10px 36px", borderRadius: 18 }}>{g.fecha}</div>
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 230 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 18, alignItems: "center" }}>
          <div style={{ opacity: a(12), transform: `translateY(${(1 - a(12)) * 40}px)`, fontFamily: "ArchivoBlack9, sans-serif", fontWeight: 900, fontSize: 46, color: "white", background: A.marino, border: "5px solid white", borderRadius: 18, padding: "10px 28px" }}>¡Quedan pocos lugares!</div>
          <div style={{ background: A.amarillo, color: A.marino, fontFamily: "Lilita, sans-serif", fontSize: 70, padding: "14px 44px", borderRadius: 999, border: `7px solid ${A.marino}`, boxShadow: `9px 9px 0 ${A.marino}`, transform: `scale(${a(20) * (1 + 0.04 * Math.sin(frame / 4))})` }}>Inscribite · link en la bio</div>
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ backgroundColor: "white", opacity: flash }} />
    </AbsoluteFill>
  );
};

export const Contador: React.FC<GuionContador> = (g) => {
  const fC = Math.round(SEG.cuenta * FPS);
  const fP = Math.round(SEG.pregunta * FPS);
  const llega = Math.round(2.4 * FPS);
  return (
    <AbsoluteFill style={{ background: A.marino }}>
      <Sequence durationInFrames={fC + fP}>
        <Tomas clips={g.clips} cada={26} />
        <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(22,48,106,0.55) 0%, rgba(22,48,106,0.35) 45%, rgba(22,48,106,0.7) 100%)" }} />
      </Sequence>
      <Sequence durationInFrames={fC}>
        <Cuenta g={g} />
        {Array.from({ length: 12 }).map((_, i) => (
          <Sequence key={i} from={10 + Math.round(Math.pow(i / 12, 0.6) * (llega - 14))} durationInFrames={8}>
            <Audio src={staticFile("sonidos/click.mp3")} volume={0.4} />
          </Sequence>
        ))}
        <Sequence from={llega}><Audio src={staticFile("sonidos/impacto.mp3")} volume={0.6} /></Sequence>
      </Sequence>
      <Sequence from={fC} durationInFrames={fP}>
        <Pregunta g={g} />
        <Audio src={staticFile("sonidos/whoosh.mp3")} volume={0.45} />
      </Sequence>
      <Sequence from={fC + fP}>
        <Final g={g} />
        <Audio src={staticFile("sonidos/impacto.mp3")} volume={0.75} />
      </Sequence>
    </AbsoluteFill>
  );
};
