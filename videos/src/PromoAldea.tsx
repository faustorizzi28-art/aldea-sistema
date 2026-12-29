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
// PROMO ALDEA: video vertical armado con varias tomas habladas.
// Cada toma se recorta (sin silencios), se alterna el encuadre con zooms,
// hay flash + whoosh en cada corte, fotos intercaladas, subtítulos al centro
// y placa final de la Escuela de Verano de Aldea de Valle.
// ---------------------------------------------------------------------------
export type Toma = { video: string; desde: number; hasta: number };
export type Foto = { foto: string; inicio: number; fin: number };
export type SubPromo = { texto: string; inicio: number; fin: number; destacar?: string };
export type GuionPromo = {
  titulo: string;
  tomas: Toma[];
  subtitulos: SubPromo[];
  fotos?: Foto[];
  gancho?: string;
  cierre?: { titulo: string; subtitulo: string; datos: string[]; cta: string };
  musica?: string | null;
  volumenMusica?: number;
};

const ALDEA = { azul: "#1E7BC8", marino: "#16306A", amarillo: "#F2CA11", blanco: "#FFFFFF", verde: "#1F8F4E" };
const SEG_CIERRE = 3.8;
const ZOOMS = [1.0, 1.16, 1.06, 1.24];

const largoTomas = (g: GuionPromo) => g.tomas.reduce((a, t) => a + (t.hasta - t.desde), 0);
export const duracionPromo = (g: GuionPromo) => Math.round((largoTomas(g) + SEG_CIERRE) * FPS);

// Tipografías de marca (locales)
const cargarFuentes = () => {
  if (typeof document === "undefined") return;
  const h = delayRender("fuentes");
  const fuentes = [
    new FontFace("ArchivoBlack9", `url(${staticFile("fuentes/archivo-900.woff2")})`, { weight: "900" }),
    new FontFace("Lilita", `url(${staticFile("fuentes/lilita-one.woff2")})`),
  ];
  Promise.all(fuentes.map((f) => f.load()))
    .then((fs) => { fs.forEach((f) => document.fonts.add(f)); continueRender(h); })
    .catch(() => continueRender(h));
};
cargarFuentes();

const PlanoToma: React.FC<{ t: Toma; k: number; largo: number }> = ({ t, k, largo }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const base = ZOOMS[k % ZOOMS.length];
  const golpe = spring({ frame, fps, config: { damping: 18, stiffness: 180 } });
  const empuje = interpolate(frame, [0, largo], [0, 0.035]); // acercamiento lento dentro del plano
  const escala = base + (1 - golpe) * 0.09 + empuje;
  return (
    <AbsoluteFill style={{ transform: `scale(${escala})`, transformOrigin: "50% 30%" }}>
      <OffthreadVideo src={staticFile(`clips/${t.video}`)} startFrom={Math.round(t.desde * fps)} endAt={Math.round(t.hasta * fps)} />
    </AbsoluteFill>
  );
};

const Flash: React.FC = () => {
  const frame = useCurrentFrame();
  return <AbsoluteFill style={{ backgroundColor: "white", opacity: interpolate(frame, [0, 5], [0.55, 0], { extrapolateRight: "clamp" }) }} />;
};

const FotoIntercalada: React.FC<{ f: Foto; largo: number }> = ({ f, largo }) => {
  const frame = useCurrentFrame();
  const entra = interpolate(frame, [0, 6], [1, 0], { extrapolateRight: "clamp" });
  const sale = interpolate(frame, [largo - 5, largo], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const zoom = interpolate(frame, [0, largo], [1.06, 1.18]);
  return (
    <AbsoluteFill style={{ transform: `translateX(${entra * 100 - sale * 100}%)`, overflow: "hidden", backgroundColor: ALDEA.marino }}>
      <Img src={staticFile(`fotos/${f.foto}`)} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${zoom})` }} />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0) 40%, rgba(0,0,0,0.35) 100%)" }} />
    </AbsoluteFill>
  );
};

const Subtitulos: React.FC<{ lista: SubPromo[] }> = ({ lista }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const seg = frame / fps;
  const actual = lista.find((s) => seg >= s.inicio && seg < s.fin);
  if (!actual) return null;
  const pop = spring({ frame: frame - Math.round(actual.inicio * fps), fps, config: { damping: 12, stiffness: 220 } });
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 560 }}>
      <div
        style={{
          transform: `scale(${0.8 + pop * 0.2})`,
          fontFamily: "ArchivoBlack9, 'Arial Black', Arial, sans-serif",
          fontWeight: 900,
          fontSize: 92,
          lineHeight: 1.08,
          color: ALDEA.blanco,
          textAlign: "center",
          maxWidth: 900,
          textTransform: "uppercase",
          WebkitTextStroke: "10px black",
          paintOrder: "stroke fill",
          textShadow: "0 8px 22px rgba(0,0,0,0.55)",
          letterSpacing: -1,
        }}
      >
        {actual.texto.split(" ").map((p, i) => {
          const limpia = p.replace(/[.,!?¿¡:;]/g, "").toLowerCase();
          const res = actual.destacar && limpia === actual.destacar.toLowerCase();
          return (
            <span key={i} style={{ color: res ? ALDEA.amarillo : undefined }}>
              {p}{" "}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const Gancho: React.FC<{ texto: string }> = ({ texto }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const e = spring({ frame, fps, config: { damping: 10 } });
  const s = interpolate(frame, [70, 82], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center", paddingTop: 210 }}>
      <div
        style={{
          transform: `scale(${e}) rotate(-2deg)`,
          opacity: s,
          background: ALDEA.amarillo,
          color: ALDEA.marino,
          fontFamily: "Lilita, 'Arial Black', sans-serif",
          fontSize: 82,
          lineHeight: 1.0,
          padding: "22px 40px",
          borderRadius: 22,
          border: `7px solid ${ALDEA.marino}`,
          boxShadow: `10px 10px 0 ${ALDEA.marino}`,
          maxWidth: 920,
          textAlign: "center",
        }}
      >
        {texto}
      </div>
    </AbsoluteFill>
  );
};

const Sello: React.FC = () => (
  <div style={{ position: "absolute", top: 70, right: 50, background: ALDEA.verde, border: `5px solid ${ALDEA.marino}`, borderRadius: 18, padding: "8px 20px", transform: "rotate(3deg)", boxShadow: `5px 5px 0 ${ALDEA.marino}` }}>
    <div style={{ fontFamily: "Lilita, sans-serif", fontSize: 40, color: ALDEA.amarillo, lineHeight: 0.95 }}>ALDEA</div>
    <div style={{ fontFamily: "Lilita, sans-serif", fontSize: 19, color: "white", letterSpacing: 3 }}>DE VALLE</div>
  </div>
);

const Cierre: React.FC<{ c: NonNullable<GuionPromo["cierre"]> }> = ({ c }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const e = spring({ frame, fps, config: { damping: 12 } });
  return (
    <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 30%, #46A8EA 0%, ${ALDEA.azul} 55%, #165FA3 100%)`, justifyContent: "center", alignItems: "center", padding: 70, opacity: interpolate(frame, [0, 6], [0, 1], { extrapolateRight: "clamp" }) }}>
      <div style={{ transform: `translateY(${(1 - e) * 90}px)`, textAlign: "center" }}>
        <div style={{ display: "inline-block", background: ALDEA.verde, border: `6px solid ${ALDEA.marino}`, borderRadius: 22, padding: "10px 28px", transform: "rotate(-3deg)", boxShadow: `7px 7px 0 ${ALDEA.marino}`, marginBottom: 40 }}>
          <div style={{ fontFamily: "Lilita, sans-serif", fontSize: 56, color: ALDEA.amarillo, lineHeight: 0.95 }}>ALDEA</div>
          <div style={{ fontFamily: "Lilita, sans-serif", fontSize: 26, color: "white", letterSpacing: 4 }}>DE VALLE</div>
        </div>
        <div style={{ fontFamily: "Lilita, sans-serif", fontSize: 128, lineHeight: 0.9, color: ALDEA.amarillo, WebkitTextStroke: `9px ${ALDEA.marino}`, paintOrder: "stroke fill", textShadow: `0 10px 0 ${ALDEA.marino}` }}>{c.titulo}</div>
        <div style={{ fontFamily: "Lilita, sans-serif", fontSize: 60, color: "white", marginTop: 22, WebkitTextStroke: `6px ${ALDEA.marino}`, paintOrder: "stroke fill" }}>{c.subtitulo}</div>
        <div style={{ marginTop: 40, display: "flex", flexDirection: "column", gap: 14, alignItems: "center" }}>
          {c.datos.map((d, i) => {
            const a = spring({ frame: frame - 8 - i * 5, fps, config: { damping: 14 } });
            return (
              <div key={i} style={{ opacity: a, transform: `scale(${0.8 + 0.2 * a})`, fontFamily: "ArchivoBlack9, sans-serif", fontWeight: 900, fontSize: 44, color: "white", background: "rgba(22,48,106,0.85)", borderRadius: 16, padding: "10px 26px" }}>{d}</div>
            );
          })}
        </div>
        <div style={{ marginTop: 46, display: "inline-block", background: ALDEA.amarillo, color: ALDEA.marino, fontFamily: "Lilita, sans-serif", fontSize: 64, padding: "16px 40px", borderRadius: 999, border: `6px solid ${ALDEA.marino}`, boxShadow: `8px 8px 0 ${ALDEA.marino}`, transform: `scale(${1 + 0.04 * Math.sin(frame / 5)})` }}>{c.cta}</div>
      </div>
    </AbsoluteFill>
  );
};

export const PromoAldea: React.FC<GuionPromo> = (g) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const fin = Math.round(largoTomas(g) * FPS);
  let cursor = 0;
  const musica = g.musica === undefined ? "ritmo-entreno.mp3" : g.musica;
  return (
    <AbsoluteFill style={{ backgroundColor: "black" }}>
      {g.tomas.map((t, k) => {
        const desde = cursor;
        const largo = Math.round((t.hasta - t.desde) * FPS);
        cursor += largo;
        return (
          <Sequence key={k} from={desde} durationInFrames={largo}>
            <PlanoToma t={t} k={k} largo={largo} />
            {k > 0 && g.tomas[k - 1].video !== t.video && <Flash />}
            {k > 0 && g.tomas[k - 1].video !== t.video && <Audio src={staticFile("sonidos/whoosh.mp3")} volume={0.22} />}
          </Sequence>
        );
      })}
      {(g.fotos ?? []).map((f, i) => {
        const d = Math.round((f.fin - f.inicio) * FPS);
        return (
          <Sequence key={"f" + i} from={Math.round(f.inicio * FPS)} durationInFrames={d}>
            <FotoIntercalada f={f} largo={d} />
          </Sequence>
        );
      })}
      <Sequence durationInFrames={fin}>
        <Sello />
        <Subtitulos lista={g.subtitulos} />
        {g.gancho && (
          <Sequence durationInFrames={84}>
            <Gancho texto={g.gancho} />
            <Audio src={staticFile("sonidos/impacto.mp3")} volume={0.45} />
          </Sequence>
        )}
        <div style={{ position: "absolute", top: 0, left: 0, height: 12, width: `${(frame / fin) * 100}%`, backgroundColor: ALDEA.amarillo }} />
      </Sequence>
      {g.cierre && (
        <Sequence from={fin}>
          <Cierre c={g.cierre} />
          <Audio src={staticFile("sonidos/impacto.mp3")} volume={0.6} />
        </Sequence>
      )}
      {musica && (
        <Audio
          src={staticFile(`musica/${musica}`)}
          loop
          volume={(f) => {
            const base = g.volumenMusica ?? 0.07;
            const sube = interpolate(f, [fin - 5, fin + 5], [base, 0.38], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            const fade = interpolate(f, [durationInFrames - 25, durationInFrames], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            return sube * fade;
          }}
        />
      )}
    </AbsoluteFill>
  );
};
