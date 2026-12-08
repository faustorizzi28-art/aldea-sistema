import React from "react";
import { Composition } from "remotion";
import { Reel, Guion, duracionTotal } from "./Reel";
import { ALTO, ANCHO, FPS } from "./marca";
import ejemplo from "../guiones/ejemplo-karate.json";
import { GuionHablado, VideoHablado, duracionHablado } from "./VideoHablado";
import hablado from "../guiones/hablado-2026-10-12.json";
import { GuionPromo, PromoAldea, duracionPromo } from "./PromoAldea";
import promo from "../guiones/aldea-temporada.json";
import { GuionPropio, VideoPropio, duracionPropio } from "./VideoPropio";
import propio from "../guiones/propio-escuela-verano.json";
import { GuionTension, Tension, duracionTension } from "./Tension";
import tension from "../guiones/tension-escuela-verano.json";

// Acá se "registran" los videos. Cada <Composition> aparece en el Estudio.
export const RemotionRoot: React.FC = () => {
  return (
    <>
    <Composition
      id="Reel"
      component={Reel}
      width={ANCHO}
      height={ALTO}
      fps={FPS}
      durationInFrames={duracionTotal(ejemplo as Guion)}
      defaultProps={ejemplo as Guion}
      // Si le pasamos otro guion (--props=guiones/otro.json), la duración se recalcula sola.
      calculateMetadata={({ props }) => ({ durationInFrames: duracionTotal(props) })}
    />
    {/* Para videos grabados hablando a cámara */}
    <Composition
      id="VideoHablado"
      component={VideoHablado}
      width={ANCHO}
      height={ALTO}
      fps={FPS}
      durationInFrames={duracionHablado(hablado as GuionHablado)}
      defaultProps={hablado as GuionHablado}
      calculateMetadata={({ props }) => ({ durationInFrames: duracionHablado(props) })}
    />
    {/* Promo de la Escuela de Verano de Aldea: varias tomas habladas */}
    <Composition
      id="PromoAldea"
      component={PromoAldea}
      width={ANCHO}
      height={ALTO}
      fps={FPS}
      durationInFrames={duracionPromo(promo as GuionPromo)}
      defaultProps={promo as GuionPromo}
      calculateMetadata={({ props }) => ({ durationInFrames: duracionPromo(props) })}
    />
    {/* Video ya editado por Fausto: subtítulos arriba, clics y flyer final */}
    <Composition
      id="VideoPropio"
      component={VideoPropio}
      width={ANCHO}
      height={ALTO}
      fps={FPS}
      durationInFrames={duracionPropio(propio as GuionPropio)}
      defaultProps={propio as GuionPropio}
      calculateMetadata={({ props }) => ({ durationInFrames: duracionPropio(props) })}
    />
    {/* Video de tensión: latidos, cortes que se aceleran y placa final */}
    <Composition
      id="Tension"
      component={Tension}
      width={ANCHO}
      height={ALTO}
      fps={FPS}
      durationInFrames={duracionTension(tension as GuionTension)}
      defaultProps={tension as GuionTension}
      calculateMetadata={({ props }) => ({ durationInFrames: duracionTension(props) })}
    />
    </>
  );
};
