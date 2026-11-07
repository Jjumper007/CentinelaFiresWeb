import { Bloom, EffectComposer, Noise, Vignette } from '@react-three/postprocessing'
import { BlendFunction } from 'postprocessing'
import { useControls } from 'leva'

/** Postproceso: bloom solo para lo que emite (fuego, isócronas), grano y viñeta. */
export function Effects() {
  const { bloom, threshold, grain, vignette } = useControls('Postproceso', {
    bloom: { value: 1.1, min: 0, max: 4 },
    threshold: { value: 0.85, min: 0, max: 2 },
    grain: { value: 0.09, min: 0, max: 0.4 },
    vignette: { value: 0.55, min: 0, max: 1 },
  })

  return (
    <EffectComposer multisampling={0}>
      <Bloom mipmapBlur intensity={bloom} luminanceThreshold={threshold} luminanceSmoothing={0.2} />
      <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={grain} />
      <Vignette offset={0.25} darkness={vignette} />
    </EffectComposer>
  )
}
