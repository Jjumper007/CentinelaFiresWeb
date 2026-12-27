import { Environment } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { Suspense, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { quality, textures } from '../lib/quality'
import { FF_POS } from '../lib/shot'
import { opening } from '../lib/timeline'
import { SUN_DIR, air } from './air'
import { AIR_LAYER } from './BlindAir'
import { fireUniforms } from './fireMaterial'

/**
 * Gradación de la historia desde que la tableta enciende el mundo: tarde de
 * verano con humo → atardecer → noche. Las claves están en pantallas de scroll.
 * El sol no se mueve (sus sombras están horneadas): cambia de color y de fuerza,
 * y de noche hace de luna.
 */
const GRADE = [
  { s: 5.5, zenith: '#4f74a3', horizon: '#c9b294', sun: '#ffe3c0', sunI: 4.2, hemi: 0.75, haze: 0.0017, glow: 0.45, env: 0.5 },
  { s: 8, zenith: '#414e6e', horizon: '#c49a7a', sun: '#ffb47a', sunI: 3.2, hemi: 0.5, haze: 0.0023, glow: 0.8, env: 0.34 },
  { s: 9.5, zenith: '#1a2032', horizon: '#63382a', sun: '#ff8846', sunI: 1.1, hemi: 0.28, haze: 0.0021, glow: 1.2, env: 0.15 },
  { s: 11, zenith: '#060810', horizon: '#161b27', sun: '#9db8ff', sunI: 0.55, hemi: 0.24, haze: 0.0016, glow: 1.6, env: 0.06 },
  { s: 13, zenith: '#05070d', horizon: '#141925', sun: '#9db8ff', sunI: 0.5, hemi: 0.22, haze: 0.0014, glow: 1.6, env: 0.06 },
].map((g) => ({ ...g, zenithC: new THREE.Color(g.zenith), horizonC: new THREE.Color(g.horizon), sunC: new THREE.Color(g.sun) }))

/** A ciegas: noche cerrada y humo a pocos metros. */
const BLIND_SKY = new THREE.Color('#040405')
const BLIND_HEMI = 0.1
const BLIND_FOG = [2, 17] as const
const OPEN_FOG = [1500, 4000] as const
const GROUND_BOUNCE = new THREE.Color('#4a3a28')

/** Para que la tableta pueda iluminar su mapa aunque la escena siga a oscuras. */
export const atmosphereLights = {
  sun: null as THREE.DirectionalLight | null,
  hemi: null as THREE.HemisphereLight | null,
}

const skyVertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const skyFragment = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uHorizon;
  uniform vec3 uSun;
  uniform vec3 uSunDir;
  varying vec3 vDir;
  void main() {
    vec3 d = normalize(vDir);
    float h = max(d.y, 0.0);
    vec3 color = mix(uHorizon, uZenith, 1.0 - pow(1.0 - h, 3.0));
    // El sol velado por el humo: un halo ancho, otro estrecho y el disco.
    float s = max(dot(d, uSunDir), 0.0);
    color += uSun * (pow(s, 5.0) * 0.22 + pow(s, 60.0) * 0.7 + smoothstep(0.9992, 0.9997, s) * 5.0);
    gl_FragColor = vec4(color, 1.0);
  }
`

export function Atmosphere() {
  const scene = useThree((s) => s.scene)
  const sun = useRef<THREE.DirectionalLight>(null)
  const hemi = useRef<THREE.HemisphereLight>(null)
  const dome = useRef<THREE.Mesh>(null)

  const { fog, sky, zenith, horizon, sunColor } = useMemo(() => {
    const sky = new THREE.ShaderMaterial({
      vertexShader: skyVertex,
      fragmentShader: skyFragment,
      uniforms: {
        uZenith: { value: BLIND_SKY.clone() },
        uHorizon: { value: BLIND_SKY.clone() },
        uSun: { value: new THREE.Color(0, 0, 0) },
        uSunDir: { value: SUN_DIR },
      },
      side: THREE.BackSide,
      depthTest: false,
      depthWrite: false,
      fog: false,
    })
    return {
      fog: new THREE.Fog(BLIND_SKY.clone(), BLIND_FOG[0], BLIND_FOG[1]),
      sky,
      zenith: new THREE.Color(),
      horizon: new THREE.Color(),
      sunColor: new THREE.Color(),
    }
  }, [])

  useLayoutEffect(() => {
    scene.fog = fog
    scene.environmentIntensity = 0
    atmosphereLights.sun = sun.current
    atmosphereLights.hemi = hemi.current
    dome.current?.layers.set(AIR_LAYER) // el mapa de la tableta no ve el cielo
    if (sun.current) {
      // Las sombras en tiempo real son solo las del bombero: el resto está horneado.
      sun.current.position.copy(FF_POS).addScaledVector(SUN_DIR, 70)
      sun.current.target.position.copy(FF_POS)
      scene.add(sun.current.target)
    }
    const light = sun.current
    return () => {
      scene.fog = null
      atmosphereLights.sun = null
      atmosphereLights.hemi = null
      if (light) scene.remove(light.target)
    }
  }, [scene, fog])

  useFrame(({ camera }) => {
    const { s, blind } = opening
    let i = 0
    while (i < GRADE.length - 2 && s > GRADE[i + 1].s) i++
    const g0 = GRADE[i]
    const g1 = GRADE[i + 1]
    const t = THREE.MathUtils.smoothstep(s, g0.s, g1.s)
    const mix = (key: 'sunI' | 'hemi' | 'haze' | 'glow' | 'env') => THREE.MathUtils.lerp(g0[key], g1[key], t)
    const lit = 1 - blind

    zenith.lerpColors(g0.zenithC, g1.zenithC, t).lerp(BLIND_SKY, blind)
    horizon.lerpColors(g0.horizonC, g1.horizonC, t).lerp(BLIND_SKY, blind)
    sunColor.lerpColors(g0.sunC, g1.sunC, t)
    const sunI = mix('sunI') * lit

    if (sun.current) {
      sun.current.color.copy(sunColor)
      sun.current.intensity = sunI
    }
    if (hemi.current) {
      hemi.current.color.copy(horizon).lerp(zenith, 0.45)
      hemi.current.groundColor.copy(GROUND_BOUNCE).lerp(horizon, 0.3)
      hemi.current.intensity = THREE.MathUtils.lerp(BLIND_HEMI, mix('hemi'), lit)
      air.uSkyColor.value.copy(hemi.current.color).multiplyScalar(hemi.current.intensity)
    }
    scene.environmentIntensity = mix('env') * lit

    // El aire: bruma de humo en el valle, más clara hacia el sol.
    air.uHaze.value.x = mix('haze') * lit * lit
    air.uHazeColor.value.copy(horizon)
    air.uHazeSun.value.copy(sunColor).multiplyScalar(0.55 * Math.min(1, sunI / 3)).add(horizon)
    air.uSunColor.value.copy(sunColor).multiplyScalar(sunI)
    fog.color.copy(horizon)
    // La niebla se abre deprisa al final: el humo «se retira» del horizonte.
    // Los dos extremos avanzan con la misma curva; si no, el inicio adelanta al
    // final a media transición y la niebla lo tapa todo.
    fog.near = THREE.MathUtils.lerp(BLIND_FOG[0], OPEN_FOG[0], lit * lit)
    fog.far = THREE.MathUtils.lerp(BLIND_FOG[1], OPEN_FOG[1], lit * lit)

    sky.uniforms.uZenith.value.copy(zenith)
    sky.uniforms.uHorizon.value.copy(horizon)
    sky.uniforms.uSun.value.copy(sunColor).multiplyScalar(Math.min(1.4, sunI * 0.5))
    dome.current?.position.copy(camera.position)

    fireUniforms.uFireGlow.value = mix('glow')
  })

  return (
    <>
      <hemisphereLight ref={hemi} intensity={BLIND_HEMI} />
      <directionalLight
        ref={sun}
        intensity={0}
        castShadow
        shadow-mapSize={[quality.shadowMap, quality.shadowMap]}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-camera-near={1}
        shadow-camera-far={150}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
      />
      <mesh ref={dome} scale={1500} renderOrder={-10} frustumCulled={false} material={sky}>
        <sphereGeometry args={[1, 32, 16]} />
      </mesh>
      {/* Reflejos y luz ambiente del cielo: llega después, no hace falta para empezar.
          En tabletas y móviles se omite: son 1,4 MB y la luz del cielo ya la da la hemisférica. */}
      {quality.tier === 'high' && (
        <Suspense fallback={null}>
          <Environment files={textures.file('sky_1k.hdr')} />
        </Suspense>
      )}
    </>
  )
}
