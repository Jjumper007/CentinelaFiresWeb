import { useFrame, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer, Noise, ToneMapping, Vignette } from '@react-three/postprocessing'
import { BlendFunction, Effect, ToneMappingMode } from 'postprocessing'
import { useControls } from 'leva'
import { useMemo } from 'react'
import * as THREE from 'three'
import { quality } from '../lib/quality'
import { apertura, opening } from '../lib/timeline'
import { useBlindVolume } from './volume/useBlindVolume'

const ashFragment = /* glsl */ `
  uniform float uAsh;
  uniform float uBlack;
  uniform float uRadius;
  uniform float uAspect;
  uniform vec2 uCenter;

  float ashGrain(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
  }

  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    vec3 color = inputColor.rgb;
    float lum = dot(color, vec3(0.2126, 0.7152, 0.0722));
    float grain = 1.0 + (ashGrain(uv * 913.0 + time) - 0.5) * 0.28;
    vec3 ash = vec3(lum) * vec3(1.0, 0.985, 0.95) * grain;

    vec2 scale = vec2(uAspect, 1.0);
    float dist = distance(uv * scale, uCenter * scale);
    float soft = 0.16;
    // Sin onda todavía, todo el cuadro es ceniza (también su centro).
    float mask = uRadius > 0.001 ? smoothstep(uRadius - soft, uRadius + soft, dist) * uAsh : uAsh;

    // Lo único que conserva su color a ciegas es el fuego.
    float saturation = (color.r - color.b) / max(color.r, 0.0001);
    // Cuenta también el amarillo del núcleo de la llama, no solo el naranja.
    float fire = smoothstep(0.4, 0.7, saturation) * smoothstep(0.6, 1.1, color.r);
    mask *= 1.0 - fire;

    // El frente de la onda de color.
    float front = (dist - uRadius) / 0.07;
    float ring = uAsh * step(0.001, uRadius) * exp(-front * front);

    color = mix(color, ash, mask) * (1.0 + ring * 0.55);
    outputColor = vec4(color * (1.0 - uBlack), inputColor.a);
  }
`

/** Ceniza (sin datos), onda de color desde la tableta y fundido a negro. */
class AshEffect extends Effect {
  constructor() {
    super('AshEffect', ashFragment, {
      uniforms: new Map<string, THREE.Uniform>([
        ['uAsh', new THREE.Uniform(1)],
        ['uBlack', new THREE.Uniform(0)],
        ['uRadius', new THREE.Uniform(0)],
        ['uAspect', new THREE.Uniform(1.78)],
        ['uCenter', new THREE.Uniform(new THREE.Vector2(0.5, 0.5))],
      ]),
    })
  }
}

const gradeFragment = /* glsl */ `
  uniform float uContrast;
  uniform float uSaturation;

  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    vec3 c = clamp(inputColor.rgb, 0.0, 1.0);
    c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, uSaturation);
    c = clamp(c, 0.0, 1.0);
    // Curva en S: más contraste sin salirse de 0–1.
    c = mix(c, c * c * (3.0 - 2.0 * c), uContrast);
    outputColor = vec4(c, inputColor.a);
  }
`

/** Etalonaje final, ya en valores de pantalla: contraste y saturación. */
class GradeEffect extends Effect {
  constructor() {
    super('GradeEffect', gradeFragment, {
      uniforms: new Map<string, THREE.Uniform>([
        ['uContrast', new THREE.Uniform(0.5)],
        ['uSaturation', new THREE.Uniform(1.15)],
      ]),
    })
  }
}

const projected = new THREE.Vector3()
/** Radio de la onda cuando ha cubierto cualquier pantalla. */
const WAVE_REACH = 2.5
/** Nada más encenderse, la pantalla ya tiene color. */
const SCREEN_HALO = 0.2

/**
 * Postproceso. La escena se dibuja en alto rango dinámico y aquí se revela como
 * una película: el aire volumétrico del Acto I (scene/volume), bloom solo para
 * lo que de verdad emite luz (fuego, sol), la ceniza del Acto I, curva de tono
 * AgX, grano y viñeta.
 */
export function Effects() {
  const { bloom, threshold, exposure, contrast, saturation, grain, vignette } = useControls('Postproceso', {
    bloom: { value: 0.7, min: 0, max: 4 },
    threshold: { value: 1.0, min: 0, max: 3 },
    exposure: { value: 1.0, min: 0.2, max: 3 },
    contrast: { value: 0.55, min: 0, max: 1 },
    saturation: { value: 1.18, min: 0, max: 2 },
    grain: { value: 0.07, min: 0, max: 0.4 },
    vignette: { value: 0.5, min: 0, max: 1 },
  })
  const camera = useThree((s) => s.camera)
  const gl = useThree((s) => s.gl)
  const size = useThree((s) => s.size)
  const ash = useMemo(() => new AshEffect(), [])
  const volume = useBlindVolume()
  const grade = useMemo(() => new GradeEffect(), [])

  useFrame(() => {
    gl.toneMappingExposure = exposure
    grade.uniforms.get('uContrast')!.value = contrast
    grade.uniforms.get('uSaturation')!.value = saturation
    const u = ash.uniforms
    const { black, blind, screen: screenOn, wave } = opening
    u.get('uBlack')!.value = black
    u.get('uAspect')!.value = size.width / size.height
    // Cuando la onda ha cubierto el cuadro, el efecto deja de intervenir.
    u.get('uAsh')!.value = wave >= 1 && blind <= 0 ? 0 : 1
    u.get('uRadius')!.value = screenOn > 0 ? Math.max(wave * WAVE_REACH, SCREEN_HALO * screenOn) : 0
    if (apertura.screen && screenOn > 0) {
      projected.setFromMatrixPosition(apertura.screen.matrixWorld).project(camera)
      ;(u.get('uCenter')!.value as THREE.Vector2).set(projected.x * 0.5 + 0.5, projected.y * 0.5 + 0.5)
    }
  })

  return (
    <EffectComposer multisampling={quality.msaa}>
      {/* El humo y la llamarada del Acto I, antes del bloom: lo que brilla, brilla. */}
      {volume && <primitive object={volume} />}
      <Bloom mipmapBlur intensity={bloom} luminanceThreshold={threshold} luminanceSmoothing={0.25} />
      <primitive object={ash} />
      <ToneMapping mode={ToneMappingMode.AGX} />
      {/* AgX sale plano a propósito: se le devuelve contraste y color, como al etalonar. */}
      <primitive object={grade} />
      <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={grain} />
      <Vignette offset={0.25} darkness={vignette} />
    </EffectComposer>
  )
}
