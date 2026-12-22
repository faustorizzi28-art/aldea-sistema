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
import { GuionSeguridad, Seguridad, duracionSeguridad } from "./Seguridad";
import seguridad from "../guiones/seguridad-pileta.json";
import { Contador, GuionContador, duracionContador } from "./Contador";
import contador from "../guiones/contador-familias.json";
import { Alerta, GuionAlerta, duracionAlerta } from "./Alerta";
import { Jornada, GuionJornada, duracionJornada } from "./Jornada";
import jornada from "../guiones/jornada-2026-12-14.json";
import alerta from "../guiones/alerta-reunion.json";
import { JornadaPro, GuionJornadaPro, duracionJornadaPro } from "./JornadaPro";
import jornadaPro from "../guiones/jornada-2026-12-22.json";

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
    {/* Historias de seguridad para las familias (--props=guiones/seguridad-*.json) */}
    <Composition
      id="Seguridad"
      component={Seguridad}
      width={ANCHO}
      height={ALTO}
      fps={FPS}
      durationInFrames={duracionSeguridad(seguridad as GuionSeguridad)}
      defaultProps={seguridad as GuionSeguridad}
      calculateMetadata={({ props }) => ({ durationInFrames: duracionSeguridad(props) })}
    />
    {/* "XX familias ya eligieron Aldea" */}
    <Composition
      id="Contador"
      component={Contador}
      width={ANCHO}
      height={ALTO}
      fps={FPS}
      durationInFrames={duracionContador()}
      defaultProps={contador as GuionContador}
    />
    <Composition
      id="Alerta"
      component={Alerta}
      width={ANCHO}
      height={ALTO}
      fps={FPS}
      durationInFrames={duracionAlerta()}
      defaultProps={alerta as GuionAlerta}
    />
    <Composition
      id="Jornada"
      component={Jornada}
      width={ANCHO}
      height={ALTO}
      fps={FPS}
      durationInFrames={duracionJornada(jornada as GuionJornada)}
      defaultProps={jornada as GuionJornada}
      calculateMetadata={({ props }) => ({ durationInFrames: duracionJornada(props) })}
    />
    <Composition
      id="JornadaPro"
      component={JornadaPro}
      width={ANCHO}
      height={ALTO}
      fps={FPS}
      durationInFrames={duracionJornadaPro(jornadaPro as GuionJornadaPro)}
      defaultProps={jornadaPro as GuionJornadaPro}
      calculateMetadata={({ props }) => ({ durationInFrames: duracionJornadaPro(props) })}
    />
    </>
  );
};
