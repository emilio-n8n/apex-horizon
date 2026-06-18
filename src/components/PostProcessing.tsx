import {
  EffectComposer,
  Bloom,
  Vignette,
  SMAA,
  ToneMapping,
  DepthOfField,
  ChromaticAberration,
  Noise,
  HueSaturation,
  BrightnessContrast,
  SSAO,
} from "@react-three/postprocessing";
import { ToneMappingMode, BlendFunction } from "postprocessing";

// Cinematic HDR pipeline:
// SSAO (contact darkening) -> Bloom (HDR highlights) -> DoF (background bokeh)
// -> Chromatic Aberration -> Film Grain -> Color grade -> ACES tonemap -> AA -> Vignette
export default function PostProcessing() {
  return (
    <EffectComposer multisampling={0} enableNormalPass>
      <SSAO
        blendDuration={0}
        intensity={18}
        radius={0.12}
        distance={0.4}
        luminanceInfluence={0.6}
        color={"#000000"}
        adaptive={false}
        bias={0.02}
        fog={false}
      />
      <Bloom
        mipmapBlur
        intensity={0.7}
        luminanceThreshold={0.6}
        luminanceSmoothing={0.25}
        radius={0.72}
      />
      <DepthOfField
        focusDistance={0.012}
        focalLength={0.05}
        bokehScale={1.6}
      />
      <ChromaticAberration
        blendFunction={BlendFunction.NORMAL}
        offset={[0.0006, 0.0009]}
        radialModulation={true}
        modulationOffset={0.3}
      />
      <Noise premultiply blendFunction={BlendFunction.OVERLAY} opacity={0.035} />
      <HueSaturation hue={0.0} saturation={0.08} />
      <BrightnessContrast brightness={-0.02} contrast={0.09} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <SMAA />
      <Vignette eskil={false} offset={0.28} darkness={0.62} />
    </EffectComposer>
  );
}
