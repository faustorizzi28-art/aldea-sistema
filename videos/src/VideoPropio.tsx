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
// VIDEO PROPIO: el video ya editado por Fausto, tal cual. Se le suma:
// subtítulos de colores arriba de la cabeza, un clic en los cortes,
// y al final una placa grande tipo flyer de la Escuela de Verano.
// (La voz se mejora antes, con ffmpeg; acá no se agrega música.)
// ---------------------------------------------------------------------------
export type SubPropio = { texto: string; inicio: number; fin: number; destacar?: string };
export type GuionPropio = {
  titulo: string;
  video: string; // en public/clips, ya con la voz mejorada
  segundos: number;
  subtitulos: SubPropio[];
  clics?: number[]; // segundos donde suena el clic (cortes)
  momentos?: { clip: string; inicio: number; fin: number }[]; // flashes de la escuela (videos sin audio)
  arriba?: number; // px desde arriba donde van los subtítulos (por defecto 230)
  flyer?: { titulo: string; subtitulo: string; datos: string[]; cta: string };
};

const SEG_FLYER = 4;
const COLORES = ["#F2CA11", "#5BC8FF", "#FF7A6B", "#7CE07A", "#FFFFFF"];
const A = { azul: "#1E7BC8", marino: "#16306A", amarillo: "#F2CA11", coral: "#FF6B5B", verde: "#1F8F4E" };

export const duracionPropio = (g: GuionPropio) => Math.round((g.segundos + (g.flyer ? SEG_FLYER : 0)) * FPS);

if (typeof document !== "undefined") {
  const h = delayRender("fuentes-propio");
  Promise.all([
    new FontFace("ArchivoBlack9", `url(${staticFile("fuentes/archivo-900.woff2")})`, { weight: "900" }),
    new FontFace("Lilita", `url(${staticFile("fuentes/lilita-one.woff2")})`),
  ].map((f) => f.load()))
    .then((fs) => { fs.forEach((f) => document.fonts.add(f)); continueRender(h); })
    .catch(() => continueRender(h));
}

const Subtitulos: React.FC<{ lista: SubPropio[]; arriba: number }> = ({ lista, arriba }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const seg = frame / fps;
  const k = lista.findIndex((s) => seg >= s.inicio && seg < s.fin);
  if (k < 0) return null;
  const s = lista[k];
  const color = COLORES[k % COLORES.length];
  const pop = spring({ frame: frame - Math.round(s.inicio * fps), fps, config: { damping: 13, stiffness: 230 } });
  return (
    <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center", paddingTop: arriba }}>
      <div
        style={{
          transform: `scale(${0.85 + pop * 0.15}) translateY(${(1 - pop) * 14}px)`,
          fontFamily: "ArchivoBlack9, 'Arial Black', sans-serif",
          fontWeight: 900,
          fontSize: 66,
          lineHeight: 1.08,
          color,
          textAlign: "center",
          maxWidth: 880,
          textTransform: "uppercase",
          WebkitTextStroke: "8px rgba(0,0,0,0.85)",
          paintOrder: "stroke fill",
          textShadow: "0 5px 14px rgba(0,0,0,0.45)",
          letterSpacing: -0.5,
        }}
      >
        {s.texto.split(" ").map((p, i) => {
          const limpia = p.replace(/[.,!?¿¡:;]/g, "").toLowerCase();
          const res = s.destacar && limpia === s.destacar.toLowerCase();
          return (
            <span key={i} style={{ color: res ? (color === "#FFFFFF" ? A.amarillo : "#FFFFFF") : undefined }}>
              {p}{" "}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// Momento de la escuela: entra con flash y zoom suave, sale con un corte
const Momento: React.FC<{ clip: string; largo: number }> = ({ clip, largo }) => {
  const frame = useCurrentFrame();
  const zoom = interpolate(frame, [0, largo], [1.12, 1.0]);
  const flash = interpolate(frame, [0, 4], [0.85, 0], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ backgroundColor: "black" }}>
      <AbsoluteFill style={{ transform: `scale(${zoom})` }}>
        <OffthreadVideo src={staticFile(`clips/${clip}`)} muted />
      </AbsoluteFill>
      <AbsoluteFill style={{ backgroundColor: "white", opacity: flash }} />
    </AbsoluteFill>
  );
};

// Placa final: flyer grande que entra de golpe (escala, temblor y flash)
const Flyer: React.FC<{ f: NonNullable<GuionPropio["flyer"]> }> = ({ f }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const golpe = spring({ frame, fps, config: { damping: 9, stiffness: 160 } });
  const escala = interpolate(golpe, [0, 1], [2.6, 1]);
  const temblor = frame < 14 ? Math.sin(frame * 2.3) * (14 - frame) * 1.6 : 0;
  const flash = interpolate(frame, [0, 6], [0.9, 0], { extrapolateRight: "clamp" });
  const giro = frame * 0.6;
  return (
    <AbsoluteFill style={{ background: A.coral, overflow: "hidden" }}>
      <AbsoluteFill style={{ background: `repeating-conic-gradient(from ${giro}deg at 50% 42%, ${A.amarillo} 0deg 9deg, ${A.coral} 9deg 24deg)` }} />
      <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 42%, rgba(255,255,255,0.35) 0%, rgba(255,255,255,0) 45%)" }} />
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: 60, transform: `translate(${temblor}px, ${-temblor * 0.6}px)` }}>
        <div style={{ transform: `scale(${escala}) rotate(-3deg)`, textAlign: "center" }}>
          <div style={{ display: "inline-block", background: A.verde, border: `7px solid ${A.marino}`, borderRadius: 24, padding: "10px 30px", boxShadow: `8px 8px 0 ${A.marino}`, marginBottom: 30 }}>
            <div style={{ fontFamily: "Lilita, sans-serif", fontSize: 62, color: A.amarillo, lineHeight: 0.95 }}>ALDEA</div>
            <div style={{ fontFamily: "Lilita, sans-serif", fontSize: 28, color: "white", letterSpacing: 4 }}>DE VALLE</div>
          </div>
          <div style={{ fontFamily: "Lilita, sans-serif", fontSize: 168, lineHeight: 0.86, color: "white", WebkitTextStroke: `12px ${A.marino}`, paintOrder: "stroke fill", textShadow: `0 14px 0 ${A.marino}` }}>{f.titulo}</div>
          <div style={{ display: "inline-block", marginTop: 26, background: A.marino, color: A.amarillo, fontFamily: "Lilita, sans-serif", fontSize: 64, padding: "8px 34px", borderRadius: 18 }}>{f.subtitulo}</div>
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 170 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 14, alignItems: "center" }}>
          {f.datos.map((d, i) => {
            const a = spring({ frame: frame - 12 - i * 5, fps, config: { damping: 12 } });
            return <div key={i} style={{ opacity: a, transform: `translateY(${(1 - a) * 40}px)`, fontFamily: "ArchivoBlack9, sans-serif", fontWeight: 900, fontSize: 46, color: "white", background: A.marino, border: "5px solid white", borderRadius: 18, padding: "10px 28px" }}>{d}</div>;
          })}
          <div style={{ marginTop: 18, background: A.amarillo, color: A.marino, fontFamily: "Lilita, sans-serif", fontSize: 72, padding: "16px 44px", borderRadius: 999, border: `7px solid ${A.marino}`, boxShadow: `9px 9px 0 ${A.marino}`, transform: `scale(${spring({ frame: frame - 28, fps, config: { damping: 8 } }) * (1 + 0.04 * Math.sin(frame / 4))})` }}>{f.cta}</div>
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ backgroundColor: "white", opacity: flash }} />
    </AbsoluteFill>
  );
};

export const VideoPropio: React.FC<GuionPropio> = (g) => {
  const fin = Math.round(g.segundos * FPS);
  return (
    <AbsoluteFill style={{ backgroundColor: "black" }}>
      <Sequence durationInFrames={fin}>
        <OffthreadVideo src={staticFile(`clips/${g.video}`)} />
        {(g.momentos ?? []).map((m, i) => {
          const largo = Math.round((m.fin - m.inicio) * FPS);
          return (
            <Sequence key={"m" + i} from={Math.round(m.inicio * FPS)} durationInFrames={largo}>
              <Momento clip={m.clip} largo={largo} />
              <Audio src={staticFile("sonidos/click.mp3")} volume={0.45} />
            </Sequence>
          );
        })}
        <Subtitulos lista={g.subtitulos} arriba={g.arriba ?? 230} />
      </Sequence>
      {(g.clics ?? []).map((t, i) => (
        <Sequence key={i} from={Math.max(0, Math.round(t * FPS) - 1)} durationInFrames={10}>
          <Audio src={staticFile("sonidos/click.mp3")} volume={0.55} />
        </Sequence>
      ))}
      {g.flyer && (
        <Sequence from={fin}>
          <Flyer f={g.flyer} />
          <Audio src={staticFile("sonidos/impacto.mp3")} volume={0.75} />
        </Sequence>
      )}
    </AbsoluteFill>
  );
};
