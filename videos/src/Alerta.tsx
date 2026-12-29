import React from "react";
import { AbsoluteFill, Audio, OffthreadVideo, Sequence, continueRender, delayRender, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { FPS } from "./marca";

// ---------------------------------------------------------------------------
// ALERTA: aviso urgente (reunión de familias). Sirena y luces rojas, fecha que
// golpea, lista de temas a ritmo de alarma y placa final con lugar y hora.
// ---------------------------------------------------------------------------
export type GuionAlerta = { alerta: string; dia: string; fecha: string; hora: string; titulo: string; sub: string; temas: string[]; lugar: string; cierre: string; clips: string[]; final?: string; diaCorto?: string; cinta?: string };

const T = { alerta: 2.7, fecha: 2.9, titulo: 3.0, temas: 2.8, final: 3.0 };
export const duracionAlerta = () => Math.round((T.alerta + T.fecha + T.titulo + T.temas + T.final) * FPS);

const A = { rojo: "#E3262B", marino: "#16306A", amarillo: "#F2CA11", verde: "#1F8F4E" };

if (typeof document !== "undefined") {
  const h = delayRender("fuentes-alerta");
  Promise.all([
    new FontFace("ArchivoBlack9", `url(${staticFile("fuentes/archivo-900.woff2")})`, { weight: "900" }),
    new FontFace("Lilita", `url(${staticFile("fuentes/lilita-one.woff2")})`),
  ].map((f) => f.load()))
    .then((fs) => { fs.forEach((f) => document.fonts.add(f)); continueRender(h); })
    .catch(() => continueRender(h));
}

const borde = (px: number, c = A.marino) => ({ WebkitTextStroke: `${px}px ${c}`, paintOrder: "stroke fill" as const, textShadow: `0 ${px}px 0 ${c}` });
const L = { fontFamily: "Lilita, sans-serif" };

const Tomas: React.FC<{ clips: string[]; cada: number; desde?: number }> = ({ clips, cada, desde = 0 }) => {
  const frame = useCurrentFrame();
  const n = Math.floor(frame / cada), d = frame - n * cada;
  return (
    <AbsoluteFill>
      <Sequence from={n * cada} durationInFrames={cada} key={n}>
        <AbsoluteFill style={{ transform: `scale(${interpolate(d, [0, cada], [1.15, 1.0])})` }}>
          <OffthreadVideo src={staticFile(`clips/${clips[(n + desde) % clips.length]}`)} muted />
        </AbsoluteFill>
      </Sequence>
      <AbsoluteFill style={{ background: "white", opacity: n > 0 ? interpolate(d, [0, 3], [0.5, 0], { extrapolateRight: "clamp" }) : 0 }} />
    </AbsoluteFill>
  );
};

// Luz de alarma girando + parpadeo rojo
const Baliza: React.FC<{ fuerza?: number }> = ({ fuerza = 1 }) => {
  const frame = useCurrentFrame();
  const on = Math.floor(frame / 6) % 2 === 0;
  return (
    <>
      <AbsoluteFill style={{ background: `conic-gradient(from ${frame * 14}deg at 50% 50%, rgba(255,40,40,${0.55 * fuerza}) 0deg 40deg, transparent 40deg 180deg, rgba(255,40,40,${0.55 * fuerza}) 180deg 220deg, transparent 220deg)`, mixBlendMode: "screen" }} />
      <AbsoluteFill style={{ background: A.rojo, opacity: (on ? 0.38 : 0.08) * fuerza }} />
      <AbsoluteFill style={{ boxShadow: `inset 0 0 ${on ? 220 : 120}px ${on ? 60 : 20}px rgba(227,38,43,${0.9 * fuerza})` }} />
    </>
  );
};

const Cinta: React.FC<{ y: number; rot: number; texto: string }> = ({ y, rot, texto }) => {
  const frame = useCurrentFrame();
  const t = Array(8).fill(texto).join("  ⚠️  ");
  return (
    <div style={{ position: "absolute", left: -200, right: -200, top: y, transform: `rotate(${rot}deg)`, background: `repeating-linear-gradient(45deg, ${A.amarillo} 0 40px, #111 40px 80px)`, padding: "10px 0", borderTop: "6px solid #111", borderBottom: "6px solid #111" }}>
      <div style={{ background: A.amarillo, whiteSpace: "nowrap", fontFamily: "ArchivoBlack9, sans-serif", fontWeight: 900, fontSize: 46, color: "#111", padding: "6px 0", transform: `translateX(${-((frame * 9) % 600)}px)` }}>{t}</div>
    </div>
  );
};

const Alarma: React.FC<{ g: GuionAlerta }> = ({ g }) => {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const [a, b] = g.alerta.split("|");
  const s = spring({ frame: frame - 4, fps, config: { damping: 8, stiffness: 220 } });
  const pulso = 1 + 0.06 * Math.abs(Math.sin(frame / 3.5));
  const temblor = Math.sin(frame * 3.3) * 7;
  return (
    <AbsoluteFill style={{ background: "#2A0608" }}>
      <AbsoluteFill style={{ opacity: 0.45 }}><Tomas clips={g.clips} cada={9} /></AbsoluteFill>
      <Baliza />
      <Cinta y={180} rot={-6} texto={g.cinta || "ATENCIÓN"} />
      <Cinta y={1600} rot={5} texto={g.cinta || "ATENCIÓN"} />
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", transform: `translate(${temblor}px, ${-temblor * 0.6}px)` }}>
        <div style={{ textAlign: "center", transform: `scale(${interpolate(s, [0, 1], [3, 1]) * pulso})`, opacity: s }}>
          <div style={{ fontSize: 230, lineHeight: 1 }}>⚠️</div>
          <div style={{ ...L, fontSize: 190, lineHeight: 0.9, color: "white", ...borde(14, "#5A0A0D") }}>{a}</div>
          <div style={{ ...L, fontSize: 150, lineHeight: 0.95, color: A.amarillo, ...borde(12, "#5A0A0D"), transform: "rotate(-3deg)" }}>{b}</div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Golpe: React.FC<{ desde: number; children: React.ReactNode; rot?: number }> = ({ desde, children, rot = 0 }) => {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const s = spring({ frame: frame - desde, fps, config: { damping: 8, stiffness: 240 } });
  return <div style={{ transform: `scale(${interpolate(s, [0, 1], [3.2, 1])}) rotate(${rot}deg)`, opacity: frame >= desde ? 1 : 0 }}>{children}</div>;
};

const Fecha: React.FC<{ g: GuionAlerta }> = ({ g }) => {
  const frame = useCurrentFrame();
  const golpes = [0, 30, 51];
  const ultimo = golpes.filter((x) => frame >= x).pop() ?? 0;
  const tr = frame - ultimo < 10 ? Math.sin(frame * 3) * (10 - (frame - ultimo)) * 3 : 0;
  const caja = { display: "inline-block", background: A.amarillo, border: `9px solid ${A.marino}`, borderRadius: 34, boxShadow: `12px 12px 0 ${A.marino}`, ...L, color: A.marino };
  return (
    <AbsoluteFill>
      <Tomas clips={g.clips} cada={12} desde={3} />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(22,48,106,.75), rgba(22,48,106,.5) 50%, rgba(22,48,106,.85))" }} />
      <Baliza fuerza={0.45} />
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", gap: 40, transform: `translate(${tr}px, ${tr * 0.5}px)` }}>
        <Golpe desde={0}><div style={{ ...L, fontSize: 150, color: "white", ...borde(12) }}>{g.dia}</div></Golpe>
        <Golpe desde={30} rot={-3}><div style={{ ...caja, fontSize: 260, lineHeight: 1, padding: "10px 60px" }}>{g.fecha}</div></Golpe>
        <Golpe desde={51} rot={2}><div style={{ ...caja, background: A.rojo, color: "white", fontSize: 200, lineHeight: 1, padding: "6px 60px", ...borde(8) }}>{g.hora}</div></Golpe>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Titulo: React.FC<{ g: GuionAlerta }> = ({ g }) => {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const [a, b] = g.titulo.split("|");
  const sub = spring({ frame: frame - 22, fps, config: { damping: 10 } });
  return (
    <AbsoluteFill>
      <Tomas clips={g.clips} cada={15} desde={5} />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(22,48,106,.35), rgba(22,48,106,.65))" }} />
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: 50 }}>
        <div style={{ textAlign: "center" }}>
          <Golpe desde={0}><div style={{ ...L, fontSize: 210, lineHeight: 0.9, color: "white", ...borde(14) }}>{a}</div></Golpe>
          <Golpe desde={8} rot={-3}><div style={{ ...L, fontSize: 150, lineHeight: 0.95, color: A.amarillo, ...borde(12) }}>{b}</div></Golpe>
          <div style={{ display: "inline-block", marginTop: 40, background: A.rojo, color: "white", fontFamily: "ArchivoBlack9, sans-serif", fontWeight: 900, fontSize: 64, padding: "14px 40px", borderRadius: 22, border: `7px solid ${A.marino}`, boxShadow: `9px 9px 0 ${A.marino}`, transform: `scale(${sub * (1 + 0.05 * Math.sin(frame / 3))}) rotate(2deg)` }}>{g.sub}</div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Temas: React.FC<{ g: GuionAlerta }> = ({ g }) => {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const cada = Math.floor((T.temas * fps) / g.temas.length);
  return (
    <AbsoluteFill>
      <Tomas clips={g.clips} cada={cada} desde={7} />
      <AbsoluteFill style={{ background: "rgba(22,48,106,.55)" }} />
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "flex-start", padding: "0 60px", gap: 24 }}>
        <div style={{ fontFamily: "ArchivoBlack9, sans-serif", fontWeight: 900, fontSize: 52, letterSpacing: 6, color: A.amarillo, marginBottom: 10 }}>TE CONTAMOS:</div>
        {g.temas.map((t, i) => {
          const s = spring({ frame: frame - i * cada, fps, config: { damping: 11, stiffness: 220 } });
          return <div key={i} style={{ ...L, fontSize: 84, color: A.marino, background: "white", border: `7px solid ${A.marino}`, borderRadius: 24, padding: "8px 30px", boxShadow: `8px 8px 0 ${A.marino}`, opacity: s, transform: `translateX(${(1 - s) * -700}px) rotate(${i % 2 ? 1.5 : -1.5}deg)` }}>{t}</div>;
        })}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Final: React.FC<{ g: GuionAlerta }> = ({ g }) => {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 9, stiffness: 170 } });
  const a = (k: number) => spring({ frame: frame - k, fps, config: { damping: 12 } });
  return (
    <AbsoluteFill style={{ background: A.rojo, overflow: "hidden" }}>
      <AbsoluteFill style={{ background: `repeating-conic-gradient(from ${frame * 0.8}deg at 50% 45%, ${A.amarillo} 0deg 9deg, ${A.rojo} 9deg 24deg)` }} />
      <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 45%, rgba(255,255,255,.35), rgba(255,255,255,0) 45%)" }} />
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
        <div style={{ textAlign: "center", transform: `scale(${interpolate(s, [0, 1], [2.6, 1])}) rotate(-3deg)` }}>
          <div style={{ display: "inline-block", background: A.verde, border: `7px solid ${A.marino}`, borderRadius: 24, padding: "10px 30px", boxShadow: `8px 8px 0 ${A.marino}`, marginBottom: 26 }}>
            <div style={{ ...L, fontSize: 64, color: A.amarillo, lineHeight: 0.95 }}>ALDEA</div>
            <div style={{ ...L, fontSize: 30, color: "white", letterSpacing: 4 }}>DE VALLE</div>
          </div>
          <div style={{ ...L, fontSize: 112, lineHeight: 0.9, color: "white", ...borde(11) }}>{(g.final || "REUNIÓN|DE FAMILIAS").split("|").map((x, i) => <React.Fragment key={i}>{i ? <br /> : null}{x}</React.Fragment>)}</div>
          <div style={{ display: "inline-block", marginTop: 26, background: A.marino, color: A.amarillo, ...L, fontSize: 84, padding: "10px 40px", borderRadius: 20 }}>{g.diaCorto || "VIE"} {g.fecha} · {g.hora}</div>
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 220 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 20, alignItems: "center" }}>
          <div style={{ opacity: a(10), transform: `translateY(${(1 - a(10)) * 40}px)`, fontFamily: "ArchivoBlack9, sans-serif", fontWeight: 900, fontSize: 44, color: "white", background: A.marino, border: "5px solid white", borderRadius: 18, padding: "10px 28px" }}>{g.lugar}</div>
          <div style={{ background: A.amarillo, color: A.marino, ...L, fontSize: 84, padding: "12px 48px", borderRadius: 999, border: `7px solid ${A.marino}`, boxShadow: `9px 9px 0 ${A.marino}`, transform: `scale(${a(18) * (1 + 0.05 * Math.sin(frame / 4))})` }}>{g.cierre}</div>
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "white", opacity: interpolate(frame, [0, 7], [1, 0], { extrapolateRight: "clamp" }) }} />
    </AbsoluteFill>
  );
};

export const Alerta: React.FC<GuionAlerta> = (g) => {
  const f = (s: number) => Math.round(s * FPS);
  const t1 = f(T.alerta), t2 = t1 + f(T.fecha), t3 = t2 + f(T.titulo), t4 = t3 + f(T.temas);
  return (
    <AbsoluteFill style={{ background: A.marino }}>
      <Audio src={staticFile("sonidos/alerta.wav")} volume={0.9} />
      <Sequence durationInFrames={t1}><Alarma g={g} /></Sequence>
      <Sequence from={t1} durationInFrames={t2 - t1}><Fecha g={g} /></Sequence>
      <Sequence from={t2} durationInFrames={t3 - t2}><Titulo g={g} /><Audio src={staticFile("sonidos/whoosh.mp3")} volume={0.5} /></Sequence>
      <Sequence from={t3} durationInFrames={t4 - t3}><Temas g={g} /></Sequence>
      <Sequence from={t4}><Final g={g} /></Sequence>
    </AbsoluteFill>
  );
};
