import React from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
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
  web?: { inicio: number; fin: number; portada: string; pantallas: string[] }; // paneo de la página en un celular
  transiciones?: { t: number; tipo: "zoom" | "barrido" | "giro" | "glitch" | "destello" }[]; // efectos llamativos en cortes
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

// Paneo de la página web dentro de un celular
const PANT_W = 620, PANT_H = Math.round(620 * 844 / 390);
const PaneoWeb: React.FC<{ w: NonNullable<GuionPropio["web"]>; largo: number }> = ({ w, largo }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const entra = spring({ frame, fps, config: { damping: 15, stiffness: 140 } });
  const sale = interpolate(frame, [largo - 6, largo], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const tramos = 1 + w.pantallas.length;
  const porTramo = largo / (tramos + 0.6);
  const tPortada = porTramo * 1.6; // la portada dura un poco más (se va bajando)
  const idx = frame < tPortada ? 0 : Math.min(tramos - 1, 1 + Math.floor((frame - tPortada) / porTramo));
  const inicioTramo = idx === 0 ? 0 : tPortada + (idx - 1) * porTramo;
  const local = frame - inicioTramo;
  const desliza = idx === 0 ? 0 : interpolate(local, [0, 7], [1, 0], { extrapolateRight: "clamp" });
  const bajar = interpolate(frame, [8, tPortada - 4], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 35%, #46A8EA 0%, ${A.azul} 55%, #165FA3 100%)`, opacity: 1 - sale }}>
      <AbsoluteFill style={{ background: "repeating-radial-gradient(circle at 50% 35%, rgba(255,255,255,0.07) 0 40px, transparent 40px 80px)" }} />
      <div style={{ position: "absolute", left: (1080 - PANT_W - 36) / 2, top: 470 + (1 - entra) * 900, width: PANT_W + 36, height: PANT_H + 36, background: "#0B0B0B", borderRadius: 70, padding: 18, boxShadow: "0 30px 80px rgba(0,0,0,0.45)" }}>
        <div style={{ width: PANT_W, height: PANT_H, borderRadius: 54, overflow: "hidden", position: "relative", background: "white" }}>
          {idx === 0 ? (
            <Img src={staticFile(`clips/${w.portada}`)} style={{ width: PANT_W, position: "absolute", top: 0, transform: `translateY(${-bajar * 0.42}%)` }} />
          ) : (
            <>
              {idx > 1 && <Img src={staticFile(`clips/${w.pantallas[idx - 2]}`)} style={{ width: PANT_W, height: PANT_H, position: "absolute", transform: `translateX(${-(1 - desliza) * 100}%)` }} />}
              {idx === 1 && desliza > 0 && <Img src={staticFile(`clips/${w.portada}`)} style={{ width: PANT_W, position: "absolute", top: 0, transform: `translateX(${-(1 - desliza) * 100}%) translateY(-42%)` }} />}
              <Img src={staticFile(`clips/${w.pantallas[idx - 1]}`)} style={{ width: PANT_W, height: PANT_H, position: "absolute", transform: `translateX(${desliza * 100}%)` }} />
            </>
          )}
        </div>
      </div>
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

// Efecto de transición sobre la imagen, según qué tan cerca estamos de un corte (d = cuadros desde el corte)
const efecto = (tipo: string, d: number): { estilo: React.CSSProperties; capa?: React.ReactNode } => {
  const R = 7; // cuadros antes y después del corte
  if (Math.abs(d) > R) return { estilo: {} };
  const x = 1 - Math.abs(d) / R; // 0 lejos, 1 en el corte
  const lado = d < 0 ? -1 : 1;
  if (tipo === "zoom") return { estilo: { transform: `scale(${1 + x * 0.45})`, filter: `blur(${x * 10}px)` } };
  if (tipo === "barrido") return { estilo: { transform: `translateX(${lado * -x * 70}%)`, filter: `blur(${x * 22}px)` } };
  if (tipo === "giro") return { estilo: { transform: `rotate(${lado * x * 18}deg) scale(${1 + x * 0.5})`, filter: `blur(${x * 8}px)` } };
  if (tipo === "glitch") {
    const j = Math.sin(d * 12.9) * 40 * x;
    return {
      estilo: { transform: `translateX(${j}px) skewX(${x * 8 * Math.sign(j || 1)}deg)`, filter: `contrast(${1 + x}) saturate(${1 + x * 2}) hue-rotate(${x * 90}deg)` },
      capa: (
        <AbsoluteFill style={{ opacity: x * 0.85, mixBlendMode: "screen" }}>
          {[0.18, 0.41, 0.63, 0.82].map((y, i) => (
            <div key={i} style={{ position: "absolute", left: 0, right: 0, top: `${(y * 100 + d * 3) % 100}%`, height: 26 + i * 10, background: ["#FF2D55", "#00E5FF", "#F2CA11", "#7CE07A"][i], transform: `translateX(${(i % 2 ? 1 : -1) * j * 3}px)` }} />
          ))}
        </AbsoluteFill>
      ),
    };
  }
  if (tipo === "destello")
    return { estilo: { transform: `scale(${1 + x * 0.25})` }, capa: <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 45%, #FFF7C2 0%, #F2CA11 45%, #FF6B5B 100%)", opacity: x * 0.95 }} /> };
  return { estilo: {} };
};

export const VideoPropio: React.FC<GuionPropio> = (g) => {
  const frame = useCurrentFrame();
  const fin = Math.round(g.segundos * FPS);
  const cerca = (g.transiciones ?? []).map((tr) => ({ ...tr, d: frame - Math.round(tr.t * FPS) })).sort((a, b) => Math.abs(a.d) - Math.abs(b.d))[0];
  const fx = cerca && frame < fin ? efecto(cerca.tipo, cerca.d) : { estilo: {} as React.CSSProperties };
  return (
    <AbsoluteFill style={{ backgroundColor: "black" }}>
      <Sequence durationInFrames={fin}>
       <AbsoluteFill style={fx.estilo}>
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
        {g.web && (
          <Sequence from={Math.round(g.web.inicio * FPS)} durationInFrames={Math.round((g.web.fin - g.web.inicio) * FPS)}>
            <PaneoWeb w={g.web} largo={Math.round((g.web.fin - g.web.inicio) * FPS)} />
            <Audio src={staticFile("sonidos/whoosh.mp3")} volume={0.3} />
          </Sequence>
        )}
       </AbsoluteFill>
        {fx.capa}
        {(g.transiciones ?? []).map((tr, i) => (
          <Sequence key={"t" + i} from={Math.max(0, Math.round(tr.t * FPS) - 5)} durationInFrames={20}>
            <Audio src={staticFile("sonidos/whoosh.mp3")} volume={0.4} />
          </Sequence>
        ))}
        <Subtitulos lista={g.subtitulos} arriba={g.arriba ?? 230} />
      </Sequence>
      {(g.clics ?? []).filter((t) => ![...(g.momentos ?? []).map((m) => m.inicio), ...(g.web ? [g.web.inicio] : []), ...(g.transiciones ?? []).map((x) => x.t)].some((x) => Math.abs(x - t) < 0.6)).map((t, i) => (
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
