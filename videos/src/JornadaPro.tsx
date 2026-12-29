import React from "react";
import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, continueRender, delayRender, interpolate, random, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { FPS } from "./marca";

// ---------------------------------------------------------------------------
// JORNADA PRO: versión mejorada del resumen del día.
// - Gancho con fotos que caen y se apilan como polaroids + sello del día.
// - Todo va al ritmo de la música (96 bpm): cada toma dura pulsos enteros.
// - Fotos horizontales enteras sobre fondo desenfocado (no se recortan caras).
// - Collages de 2 fotos, clips de video, confeti para los momentos de festejo.
// - Barra del día con un sol que avanza y placa final con cuenta regresiva.
// Las tomas van en public/clips/ (no se suben al repo: son fotos de chicos).
// ---------------------------------------------------------------------------
export type TomaPro = string | { src: string; h?: boolean; x?: number; y?: number };
export type MomentoPro = { etiqueta: string; emoji: string; tomas: TomaPro[]; collage?: boolean; triptico?: boolean; confeti?: boolean; pulsos?: number };
export type AvisoPro = { ceja: string; dia: string; titulo: string; lineas: string[]; fiestas?: boolean }; // fiestas: placa navideña (verde, bastón y nieve)
export type GuionJornadaPro = {
  ceja: string; // "DÍA 7"
  fecha: string; // "Martes 22/12"
  pregunta: string; // "¿Qué pasó|hoy?" (| = salto)
  pila: TomaPro[]; // 5 a 7 fotos para el gancho
  momentos: MomentoPro[];
  cuenta?: { numero: number; titulo: string; items: string[] }; // placa "faltan N días"
  aviso?: AvisoPro; // aviso importante: va después del gancho y otra vez al final
  cierre: string;
  firma: string;
  musica?: string | null;
  bpm?: number;
};

const C = { azul: "#1E7BC8", marino: "#16306A", amarillo: "#F2CA11", coral: "#FF6B5B", verde: "#6CC23A", blanco: "#FFFFFF" };
const LIL = { fontFamily: "LilitaPro, sans-serif" };
const ARC = { fontFamily: "ArchivoPro, sans-serif", fontWeight: 900 as const };
const borde = (px: number, c = C.marino) => ({ WebkitTextStroke: `${px}px ${c}`, paintOrder: "stroke fill" as const, textShadow: `0 ${px}px 0 ${c}` });
const lineas = (s: string) => s.split("|").map((l, i) => <div key={i}>{l}</div>);
const src = (t: TomaPro) => (typeof t === "string" ? t : t.src);
const esH = (t: TomaPro) => typeof t !== "string" && !!t.h;
const ENTRA = 7; // cuadros de la entrada de cada toma

if (typeof document !== "undefined") {
  const h = delayRender("fuentes-jornada-pro");
  Promise.all([
    new FontFace("ArchivoPro", `url(${staticFile("fuentes/archivo-900.woff2")})`, { weight: "900" }),
    new FontFace("LilitaPro", `url(${staticFile("fuentes/lilita-one.woff2")})`),
  ].map((f) => f.load()))
    .then((fs) => { fs.forEach((f) => document.fonts.add(f)); continueRender(h); })
    .catch(() => continueRender(h));
}

// --- tiempos ---------------------------------------------------------------
const pulso = (g: GuionJornadaPro) => (60 / (g.bpm ?? 96)) * FPS;
const PILA_CADA = 6, PREG = 18, SELLO = 34;
const cuadrosGancho = (g: GuionJornadaPro) => PREG + g.pila.length * PILA_CADA + SELLO;
const pulsosMomento = (m: MomentoPro) => m.pulsos ?? (m.triptico ? 6 : m.collage ? 3 : m.tomas.length * 2);
const T_CUENTA = 4.6, T_FIRMA = 2.4, T_AVISO_INI = 3.6, T_AVISO_FIN = 5.4;
const cuadrosAvisoIni = (g: GuionJornadaPro) => (g.aviso ? Math.round(T_AVISO_INI * FPS) : 0);
const cuadrosFinal = (g: GuionJornadaPro) => Math.round(((g.cuenta ? T_CUENTA : 0) + (g.aviso ? T_AVISO_FIN : 0) + T_FIRMA) * FPS);
export const duracionJornadaPro = (g: GuionJornadaPro) => {
  const p = pulso(g);
  return cuadrosGancho(g) + cuadrosAvisoIni(g) + Math.round(g.momentos.reduce((t, m) => t + pulsosMomento(m), 0) * p) + cuadrosFinal(g);
};

// --- piezas ----------------------------------------------------------------
const Foto: React.FC<{ t: TomaPro; style?: React.CSSProperties }> = ({ t, style }) => {
  const s = src(t);
  return /\.(mp4|mov|webm)$/i.test(s)
    ? <OffthreadVideo src={staticFile(`clips/${s}`)} muted style={style} />
    : <Img src={staticFile(`clips/${s}`)} style={style} />;
};

// Una toma: entra de costado con barrido; las horizontales van enteras en una tarjeta.
const Toma: React.FC<{ t: TomaPro; dur: number; i: number }> = ({ t, dur, i }) => {
  const frame = useCurrentFrame();
  const dir = i % 2 ? -1 : 1;
  const e = interpolate(frame, [0, ENTRA], [1, 0], { extrapolateRight: "clamp" });
  const ease = e * e;
  const z = interpolate(frame, [0, dur + ENTRA], i % 2 ? [1.12, 1.02] : [1.02, 1.12]);
  const caja: React.CSSProperties = { transform: `translateX(${dir * ease * 1100}px) skewX(${-dir * ease * 12}deg)`, filter: `blur(${ease * 14}px)` };
  const cover: React.CSSProperties = { width: "100%", height: "100%", objectFit: "cover" };
  return (
    <AbsoluteFill style={{ ...caja, background: C.marino }}>
      {esH(t) ? (
        <>
          <Foto t={t} style={{ ...cover, transform: "scale(1.25)", filter: "blur(36px) brightness(0.55) saturate(1.3)" }} />
          <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
            <div style={{ transform: `scale(${z * 0.98}) rotate(${i % 2 ? 1.6 : -1.6}deg)`, background: C.blanco, padding: 14, borderRadius: 26, boxShadow: "0 30px 60px rgba(0,0,0,0.45)" }}>
              <Foto t={t} style={{ width: 990, height: "auto", display: "block", borderRadius: 16 }} />
            </div>
          </AbsoluteFill>
        </>
      ) : (
        <Foto t={t} style={{ ...cover, transform: `scale(${z})` }} />
      )}
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.35) 0%, rgba(0,0,0,0) 22%, rgba(0,0,0,0) 62%, rgba(0,0,0,0.6) 100%)" }} />
    </AbsoluteFill>
  );
};

// Collage: dos fotos apiladas que entran desde lados opuestos.
const Collage: React.FC<{ a: TomaPro; b: TomaPro; dur: number }> = ({ a, b, dur }) => {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const sa = spring({ frame, fps, config: { damping: 14, stiffness: 160 } });
  const sb = spring({ frame: frame - 6, fps, config: { damping: 14, stiffness: 160 } });
  const z = interpolate(frame, [0, dur], [1.0, 1.08]);
  const mitad = (t: TomaPro, s: number, lado: number, top: boolean): React.CSSProperties => ({
    position: "absolute", left: 30, right: 30, height: 905, top: top ? 40 : 975, overflow: "hidden", borderRadius: 30,
    border: `10px solid ${C.blanco}`, boxShadow: "0 20px 40px rgba(0,0,0,0.35)",
    transform: `translateX(${(1 - s) * lado * 1150}px) rotate(${(top ? -1 : 1) * 1.2}deg)`,
  });
  const img: React.CSSProperties = { width: "100%", height: "100%", objectFit: "cover", transform: `scale(${z})` };
  return (
    <AbsoluteFill style={{ background: `linear-gradient(160deg, ${C.azul}, ${C.marino})` }}>
      <div style={mitad(a, sa, -1, true)}><Foto t={a} style={img} /></div>
      <div style={mitad(b, sb, 1, false)}><Foto t={b} style={img} /></div>
    </AbsoluteFill>
  );
};

// Tríptico: tres fotos a pantalla completa (una franja cada una), sin márgenes.
// Cada foto queda fija en el punto donde están los chicos (x/y en %) con un zoom suave.
const Triptico: React.FC<{ tomas: TomaPro[]; dur: number; n: number }> = ({ tomas, dur, n }) => {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const H = 640;
  return (
    <AbsoluteFill style={{ background: C.blanco }}>
      {tomas.slice(0, 3).map((t, k) => {
        const s = spring({ frame: frame - k * 6, fps, config: { damping: 15, stiffness: 150 } });
        const lado = (k + n) % 2 ? 1 : -1;
        const fx = typeof t === "string" ? 50 : t.x ?? 50, fy = typeof t === "string" ? 50 : t.y ?? 50;
        const z = interpolate(frame, [0, dur], (k + n) % 2 ? [1.12, 1.02] : [1.02, 1.12], { extrapolateRight: "clamp" });
        return (
          <div key={k} style={{ position: "absolute", left: 0, right: 0, top: k * H + (k ? 3 : 0), height: H - (k === 1 ? 6 : 3), overflow: "hidden",
            transform: `translateX(${(1 - s) * lado * 1100}px)` }}>
            <Foto t={t} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: `${fx}% ${fy}%`, transform: `scale(${z})`, transformOrigin: `${fx}% ${fy}%` }} />
          </div>
        );
      })}
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0) 16%, rgba(0,0,0,0) 72%, rgba(0,0,0,0.45) 100%)" }} />
    </AbsoluteFill>
  );
};

// Aviso importante: franjas de advertencia, título que late y los datos que entran de a uno.
const Aviso: React.FC<{ a: AvisoPro; largo: boolean }> = ({ a, largo }) => {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const sc = spring({ frame, fps, config: { damping: 8, stiffness: 220 } });
  const st = spring({ frame: frame - 6, fps, config: { damping: 7, stiffness: 200 } });
  const late = 1 + 0.045 * Math.sin(frame / 3.2);
  const fi = !!a.fiestas;
  const sacudon = !fi && frame < 12 ? Math.sin(frame * 2.4) * (12 - frame) * 2.5 : 0;
  const [f1, f2] = fi ? ["#E2483A", C.blanco] : [C.amarillo, C.marino];
  const franja = (top: boolean): React.CSSProperties => ({ position: "absolute", left: 0, right: 0, height: 70, [top ? "top" : "bottom"]: 0,
    background: `repeating-linear-gradient(135deg, ${f1} 0 50px, ${f2} 50px 100px)`, backgroundPosition: `${frame * (fi ? 3 : 6) * (top ? 1 : -1)}px 0` });
  const sombra = fi ? "#0B3D1C" : "#4A0D08";
  const cada = largo ? 9 : 6;
  return (
    <AbsoluteFill style={{ background: fi ? `radial-gradient(circle at 50% 40%, #2E9E4F 0%, #0E4A22 80%)` : `radial-gradient(circle at 50% 40%, #E2483A 0%, #8E1B12 80%)`, justifyContent: "center", alignItems: "center", textAlign: "center", transform: `translateX(${sacudon}px)` }}>
      <AbsoluteFill style={{ background: `repeating-conic-gradient(from ${frame * 1.2}deg at 50% 40%, rgba(255,255,255,0.07) 0deg 10deg, transparent 10deg 20deg)` }} />
      {fi ? Array.from({ length: 46 }).map((_, k) => {
        const x = random("nx" + k) * 1080, v = 2 + random("nv" + k) * 4, r = 6 + random("nr" + k) * 14;
        const y = ((random("ny" + k) * 1920 + frame * v) % 2000) - 40;
        return <div key={k} style={{ position: "absolute", left: x + Math.sin((frame + k * 9) / 14) * 20, top: y, width: r, height: r, borderRadius: "50%", background: k % 7 ? "rgba(255,255,255,0.85)" : C.amarillo }} />;
      }) : null}
      <div style={franja(true)} /><div style={franja(false)} />
      <div style={{ ...ARC, fontSize: 64, color: C.marino, background: C.amarillo, padding: "10px 36px", borderRadius: 18, border: `7px solid ${C.marino}`, transform: `scale(${sc}) rotate(-3deg)`, boxShadow: `0 10px 0 ${C.marino}` }}>{a.ceja}</div>
      <div style={{ ...LIL, fontSize: 80, color: C.blanco, marginTop: 40, opacity: st, ...borde(7, sombra) }}>{a.dia}</div>
      <div style={{ ...ARC, fontSize: 132, lineHeight: 0.98, color: C.amarillo, marginTop: 18, transform: `scale(${interpolate(st, [0, 1], [2.6, 1]) * late})`, opacity: Math.min(1, st * 1.4), ...borde(11, sombra) }}>
        {lineas(a.titulo)}
      </div>
      <div style={{ marginTop: 48, display: "flex", flexDirection: "column", gap: 24, alignItems: "center" }}>
        {a.lineas.map((it, k) => {
          const s = spring({ frame: frame - 16 - k * cada, fps, config: { damping: 12, stiffness: 170 } });
          const fuerte = k === 0;
          return (
            <div key={k} style={{ ...LIL, fontSize: fuerte ? 92 : 64, color: C.marino, background: C.blanco, padding: fuerte ? "14px 44px 22px" : "12px 34px 18px", borderRadius: 24, whiteSpace: "nowrap",
              border: `6px solid ${C.marino}`, boxShadow: `0 9px 0 ${C.marino}`, opacity: s, transform: `translateX(${(1 - s) * (k % 2 ? 700 : -700)}px) rotate(${k % 2 ? 1.5 : -1.5}deg)` }}>{it}</div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// Etiqueta: burbuja con emoji que explota y el texto que aparece palabra por palabra.
const Etiqueta: React.FC<{ texto: string; emoji: string; n: number }> = ({ texto, emoji, n }) => {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const se = spring({ frame, fps, config: { damping: 7, stiffness: 240 } });
  const sc = spring({ frame: frame - 4, fps, config: { damping: 13, stiffness: 190 } });
  const palabras = texto.split(" ");
  const fs = Math.min(92, Math.floor(1500 / Math.max(10, texto.length)));
  const color = [C.amarillo, C.coral, C.verde, C.azul][n % 4];
  const tinta = color === C.amarillo ? C.marino : C.blanco;
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 290 }}>
      <div style={{ display: "flex", alignItems: "center", transform: `rotate(${n % 2 ? 2 : -2}deg)` }}>
        <div style={{ width: 150, height: 150, borderRadius: 999, background: C.blanco, border: `8px solid ${C.marino}`, display: "flex", justifyContent: "center", alignItems: "center",
          fontSize: 86, transform: `scale(${se}) rotate(${interpolate(se, [0, 1], [-90, 0])}deg)`, zIndex: 2, boxShadow: `0 10px 0 ${C.marino}` }}>{emoji}</div>
        <div style={{ ...LIL, fontSize: fs, whiteSpace: "nowrap", background: color, color: tinta, padding: "14px 40px 22px 56px", marginLeft: -34, borderRadius: 26,
          border: `8px solid ${C.marino}`, boxShadow: `0 10px 0 ${C.marino}`, transformOrigin: "left center", transform: `scaleX(${sc})` }}>
          {palabras.map((p, k) => {
            const sp = spring({ frame: frame - 8 - k * 3, fps, config: { damping: 10, stiffness: 220 } });
            return <span key={k} style={{ display: "inline-block", opacity: sp, transform: `translateY(${interpolate(sp, [0, 1], [30, 0])}px)`, marginRight: k < palabras.length - 1 ? "0.25em" : 0 }}>{p}</span>;
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// Barra del día: chip con el día y un sol que avanza por segmentos (uno por momento).
const BarraDia: React.FC<{ g: GuionJornadaPro; cortes: number[]; total: number }> = ({ g, cortes, total }) => {
  const frame = useCurrentFrame();
  const ancho = 700;
  const avance = Math.min(1, frame / total);
  const entra = interpolate(frame, [0, 10], [-200, 0], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ alignItems: "center", paddingTop: 175, transform: `translateY(${entra}px)` }}>
      <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
        <div style={{ ...ARC, fontSize: 40, color: C.marino, background: C.amarillo, padding: "6px 22px", borderRadius: 14, border: `5px solid ${C.marino}` }}>{g.ceja}</div>
        <div style={{ ...LIL, fontSize: 40, color: C.blanco, background: "rgba(22,48,106,0.85)", padding: "6px 24px 10px", borderRadius: 999 }}>{g.fecha}</div>
      </div>
      <div style={{ position: "relative", width: ancho, height: 46, marginTop: 18 }}>
        {cortes.slice(0, -1).map((c, k) => {
          const a = c / total, b = cortes[k + 1] / total;
          const lleno = Math.max(0, Math.min(1, (avance - a) / (b - a)));
          return (
            <div key={k} style={{ position: "absolute", top: 17, height: 12, left: a * ancho + 4, width: (b - a) * ancho - 8, borderRadius: 99, background: "rgba(255,255,255,0.35)", overflow: "hidden" }}>
              <div style={{ width: `${lleno * 100}%`, height: "100%", background: C.amarillo }} />
            </div>
          );
        })}
        <div style={{ position: "absolute", left: avance * ancho - 23, top: 0, fontSize: 40, transform: `rotate(${frame * 4}deg)` }}>☀️</div>
      </div>
    </AbsoluteFill>
  );
};

// Confeti de colores que cae (para cumples y festejos).
const Confeti: React.FC = () => {
  const frame = useCurrentFrame();
  const piezas = Array.from({ length: 70 }, (_, k) => {
    const x = random(`x${k}`) * 1080, v = 9 + random(`v${k}`) * 12, d = random(`d${k}`) * 40;
    const y = -60 + (frame - d) * v, giro = (frame + d) * (6 + random(`g${k}`) * 8);
    const c = [C.amarillo, C.coral, C.verde, C.azul, C.blanco][k % 5];
    return <div key={k} style={{ position: "absolute", left: x + Math.sin((frame + k) / 6) * 30, top: y, width: 20, height: 34, background: c, borderRadius: 4, transform: `rotate(${giro}deg)` }} />;
  });
  return <AbsoluteFill style={{ pointerEvents: "none" }}>{piezas}</AbsoluteFill>;
};

// Gancho: pregunta, fotos que caen y se apilan como polaroids, sello del día con sacudón.
const Gancho: React.FC<{ g: GuionJornadaPro }> = ({ g }) => {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const sp = spring({ frame, fps, config: { damping: 9, stiffness: 220 } });
  const finPila = PREG + g.pila.length * PILA_CADA;
  const fs = frame - finPila;
  const ss = spring({ frame: fs, fps, config: { damping: 7, stiffness: 260 } });
  const sacudon = fs >= 0 && fs < 10 ? Math.sin(fs * 2.6) * (10 - fs) * 3 : 0;
  const sf = spring({ frame: fs - 8, fps, config: { damping: 12 } });
  return (
    <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 45%, ${C.azul} 0%, ${C.marino} 70%)`, transform: `translate(${sacudon}px, ${sacudon * 0.6}px)` }}>
      <AbsoluteFill style={{ background: `repeating-conic-gradient(from ${frame * 1.5}deg at 50% 50%, rgba(255,255,255,0.06) 0deg 12deg, transparent 12deg 24deg)` }} />
      {g.pila.map((t, k) => {
        const s = spring({ frame: frame - PREG - k * PILA_CADA, fps, config: { damping: 12, stiffness: 200 } });
        if (frame < PREG + k * PILA_CADA) return null;
        const rot = (random(`r${k}`) - 0.5) * 22, dx = (random(`x${k}`) - 0.5) * 240, dy = (random(`y${k}`) - 0.5) * 300;
        return (
          <AbsoluteFill key={k} style={{ justifyContent: "center", alignItems: "center" }}>
            <div style={{ background: C.blanco, padding: "18px 18px 70px", borderRadius: 10, boxShadow: "0 24px 50px rgba(0,0,0,0.5)",
              transform: `translate(${dx}px, ${dy + 40}px) rotate(${rot}deg) scale(${interpolate(s, [0, 1], [2.2, 1])})`, opacity: Math.min(1, s * 2) }}>
              <Foto t={t} style={{ width: 680, height: 820, objectFit: "cover", display: "block" }} />
            </div>
          </AbsoluteFill>
        );
      })}
      {fs >= 0 ? <AbsoluteFill style={{ background: C.marino, opacity: 0.55 * Math.min(1, ss) }} /> : null}
      <AbsoluteFill style={{ alignItems: "center", textAlign: "center", paddingTop: fs >= 0 ? 260 : 210 }}>
        <div style={{ ...LIL, fontSize: 132, lineHeight: 1.0, color: C.blanco, transform: `scale(${interpolate(sp, [0, 1], [0.2, 1])}) rotate(-3deg)`, ...borde(9) }}>
          {lineas(g.pregunta)}
        </div>
      </AbsoluteFill>
      {fs >= 0 ? (
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", textAlign: "center", paddingTop: 260 }}>
          <div style={{ ...ARC, fontSize: 260, color: C.amarillo, lineHeight: 1, transform: `scale(${interpolate(ss, [0, 1], [3.2, 1])}) rotate(-6deg)`, opacity: Math.min(1, ss * 1.5), ...borde(12) }}>
            {g.ceja}
          </div>
          <div style={{ ...LIL, fontSize: 60, color: C.blanco, marginTop: 34, opacity: sf, transform: `translateY(${interpolate(sf, [0, 1], [60, 0])}px)`, background: C.coral, padding: "8px 36px 14px", borderRadius: 999, border: `6px solid ${C.marino}` }}>{g.fecha}</div>
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};

// Placa de cuenta regresiva: número grande y los avisos que entran de a uno.
const Cuenta: React.FC<{ c: NonNullable<GuionJornadaPro["cuenta"]> }> = ({ c }) => {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const sn = spring({ frame, fps, config: { damping: 8, stiffness: 180 } });
  const st = spring({ frame: frame - 10, fps, config: { damping: 12 } });
  const pulsoAro = 1 + 0.06 * Math.sin(frame / 4);
  return (
    <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 30%, #2E8B3E 0%, #14532D 75%)`, alignItems: "center", textAlign: "center", paddingTop: 230 }}>
      <AbsoluteFill style={{ background: `repeating-linear-gradient(135deg, rgba(255,255,255,0.05) 0 30px, transparent 30px 60px)` }} />
      <div style={{ ...LIL, fontSize: 70, color: C.blanco, opacity: st, ...borde(6, "#0B3A1C") }}>{c.titulo}</div>
      <div style={{ width: 360, height: 360, borderRadius: 999, background: C.coral, border: `14px solid ${C.blanco}`, marginTop: 30, display: "flex", justifyContent: "center", alignItems: "center",
        transform: `scale(${sn * pulsoAro}) rotate(${interpolate(sn, [0, 1], [-30, 0])}deg)`, boxShadow: "0 20px 0 #0B3A1C" }}>
        <div style={{ ...ARC, fontSize: 250, color: C.blanco, lineHeight: 1, ...borde(10, "#7A1F17") }}>{c.numero}</div>
      </div>
      <div style={{ ...LIL, fontSize: 64, color: C.amarillo, marginTop: 34, opacity: st, ...borde(6, "#0B3A1C") }}>{c.numero === 1 ? "DÍA" : "DÍAS"} 🎄</div>
      <div style={{ marginTop: 40, display: "flex", flexDirection: "column", gap: 22, alignItems: "center" }}>
        {c.items.map((it, k) => {
          const s = spring({ frame: frame - 22 - k * 9, fps, config: { damping: 12, stiffness: 170 } });
          return (
            <div key={k} style={{ ...LIL, fontSize: 52, color: C.marino, background: C.blanco, padding: "12px 34px 18px", borderRadius: 22, whiteSpace: "nowrap",
              boxShadow: `0 8px 0 ${C.amarillo}`, opacity: s, transform: `translateX(${(1 - s) * (k % 2 ? 600 : -600)}px)` }}>{it}</div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const Firma: React.FC<{ g: GuionJornadaPro }> = ({ g }) => {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const s1 = spring({ frame, fps, config: { damping: 9, stiffness: 170 } });
  const s2 = spring({ frame: frame - 12, fps, config: { damping: 12 } });
  return (
    <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 42%, ${C.azul} 0%, ${C.marino} 75%)`, justifyContent: "center", alignItems: "center", textAlign: "center" }}>
      <AbsoluteFill style={{ background: `repeating-conic-gradient(from ${frame}deg at 50% 42%, rgba(242,202,17,0.10) 0deg 10deg, transparent 10deg 20deg)` }} />
      <div style={{ ...LIL, fontSize: 128, lineHeight: 1.02, color: C.amarillo, transform: `scale(${interpolate(s1, [0, 1], [0.3, 1])})`, opacity: s1, ...borde(9, "#0B1B40") }}>
        {lineas(g.cierre)}
      </div>
      <div style={{ ...LIL, fontSize: 62, color: C.blanco, marginTop: 50, opacity: s2, transform: `translateY(${interpolate(s2, [0, 1], [60, 0])}px)` }}>
        {lineas(g.firma)}
      </div>
    </AbsoluteFill>
  );
};

export const JornadaPro: React.FC<GuionJornadaPro> = (g) => {
  const p = pulso(g);
  const avisoIni = cuadrosAvisoIni(g);
  const gancho = cuadrosGancho(g) + avisoIni;
  const total = duracionJornadaPro(g);
  const bloques: React.ReactNode[] = [];
  const cortes: number[] = [0];
  let pulsos = 0, k = 0;
  const aCuadro = (n: number) => gancho + Math.round(n * p);
  g.momentos.forEach((m, mi) => {
    const ini = aCuadro(pulsos);
    if (m.triptico && m.tomas.length >= 3) {
      const fin = aCuadro(pulsos + pulsosMomento(m));
      bloques.push(<Sequence key={`p${mi}`} from={ini} durationInFrames={fin - ini + ENTRA}><Triptico tomas={m.tomas} dur={fin - ini} n={mi} /></Sequence>);
    } else if (m.collage && m.tomas.length >= 2) {
      const fin = aCuadro(pulsos + pulsosMomento(m));
      bloques.push(<Sequence key={`c${mi}`} from={ini} durationInFrames={fin - ini + ENTRA}><Collage a={m.tomas[0]} b={m.tomas[1]} dur={fin - ini} /></Sequence>);
    } else {
      const porToma = pulsosMomento(m) / m.tomas.length;
      m.tomas.forEach((t, ti) => {
        const a = aCuadro(pulsos + ti * porToma), b = aCuadro(pulsos + (ti + 1) * porToma);
        bloques.push(<Sequence key={`t${k}`} from={a} durationInFrames={b - a + ENTRA}><Toma t={t} dur={b - a} i={k} /></Sequence>);
        k++;
      });
    }
    pulsos += pulsosMomento(m);
    const fin = aCuadro(pulsos);
    if (m.confeti) bloques.push(<Sequence key={`f${mi}`} from={ini} durationInFrames={fin - ini}><Confeti /></Sequence>);
    bloques.push(<Sequence key={`e${mi}`} from={ini} durationInFrames={fin - ini}><Etiqueta texto={m.etiqueta} emoji={m.emoji} n={mi} /></Sequence>);
    cortes.push(fin - gancho);
  });
  const finMomentos = aCuadro(pulsos);
  const tCuenta = g.cuenta ? Math.round(T_CUENTA * FPS) : 0;
  const tAvisoFin = g.aviso ? Math.round(T_AVISO_FIN * FPS) : 0;
  const musica = g.musica === undefined ? "ritmo-entreno.mp3" : g.musica;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Sequence durationInFrames={gancho - avisoIni + ENTRA}><Gancho g={g} /></Sequence>
      {g.aviso ? <Sequence from={gancho - avisoIni} durationInFrames={avisoIni}><Aviso a={g.aviso} largo={false} /></Sequence> : null}
      {bloques}
      <Sequence from={gancho} durationInFrames={finMomentos - gancho}><BarraDia g={g} cortes={cortes} total={finMomentos - gancho} /></Sequence>
      {g.cuenta ? <Sequence from={finMomentos} durationInFrames={tCuenta}><Cuenta c={g.cuenta} /></Sequence> : null}
      {g.aviso ? <Sequence from={finMomentos + tCuenta} durationInFrames={tAvisoFin}><Aviso a={g.aviso} largo /></Sequence> : null}
      <Sequence from={finMomentos + tCuenta + tAvisoFin}><Firma g={g} /></Sequence>
      {musica ? (
        <Audio src={staticFile(`musica/${musica}`)} volume={(f) => interpolate(f, [0, 10, total - 25, total], [0, 0.6, 0.6, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} />
      ) : null}
    </AbsoluteFill>
  );
};
