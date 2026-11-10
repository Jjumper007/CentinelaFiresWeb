import { useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { opening } from '../lib/timeline'

/**
 * Gradación de la historia desde que la tableta enciende el mundo: verano con
 * humo → atardecer → noche de datos. Las claves están en pantallas de scroll.
 */
const GRADE = [
  { s: 5.5, sky: '#c79c74', sun: '#ffd2a0', sunI: 2.2, hemi: 0.9, fogFar: 380 },
  { s: 8, sky: '#7a4029', sun: '#ff9a5a', sunI: 1.4, hemi: 0.55, fogFar: 300 },
  { s: 9.5, sky: '#2b1610', sun: '#ff7a3a', sunI: 0.7, hemi: 0.3, fogFar: 340 },
  { s: 11, sky: '#0a0c10', sun: '#8fb4ff', sunI: 0.35, hemi: 0.18, fogFar: 520 },
  { s: 13, sky: '#06070a', sun: '#8fb4ff', sunI: 0.3, hemi: 0.15, fogFar: 600 },
].map((g) => ({ ...g, skyC: new THREE.Color(g.sky), sunC: new THREE.Color(g.sun) }))

/** A ciegas: noche cerrada y humo a pocos metros. */
const BLIND_SKY = new THREE.Color('#050506')
const BLIND_HEMI = 0.16
const BLIND_FOG_NEAR = 2
const BLIND_FOG_FAR = 17
const OPEN_FOG_NEAR = 60

/** Para que la tableta pueda iluminar su mapa aunque la escena siga a oscuras. */
export const atmosphereLights = {
  sun: null as THREE.DirectionalLight | null,
  hemi: null as THREE.HemisphereLight | null,
}

export function Atmosphere() {
  const scene = useThree((s) => s.scene)
  const sun = useRef<THREE.DirectionalLight>(null)
  const hemi = useRef<THREE.HemisphereLight>(null)
  const { fog, bg, tmp } = useMemo(() => {
    const bg = BLIND_SKY.clone()
    return { fog: new THREE.Fog(bg, BLIND_FOG_NEAR, BLIND_FOG_FAR), bg, tmp: new THREE.Color() }
  }, [])

  useLayoutEffect(() => {
    scene.background = bg
    scene.fog = fog
    atmosphereLights.sun = sun.current
    atmosphereLights.hemi = hemi.current
    return () => {
      scene.background = null
      scene.fog = null
      atmosphereLights.sun = null
      atmosphereLights.hemi = null
    }
  }, [scene, bg, fog])

  useFrame(() => {
    const { s, blind } = opening
    let i = 0
    while (i < GRADE.length - 2 && s > GRADE[i + 1].s) i++
    const g0 = GRADE[i]
    const g1 = GRADE[i + 1]
    const t = THREE.MathUtils.smoothstep(s, g0.s, g1.s)
    const lit = 1 - blind

    bg.lerpColors(g0.skyC, g1.skyC, t).lerp(BLIND_SKY, blind)
    fog.color.copy(bg)
    fog.near = THREE.MathUtils.lerp(BLIND_FOG_NEAR, OPEN_FOG_NEAR, lit)
    // La niebla se abre deprisa al final: el humo «se retira» del horizonte.
    fog.far = THREE.MathUtils.lerp(BLIND_FOG_FAR, THREE.MathUtils.lerp(g0.fogFar, g1.fogFar, t), lit * lit)
    if (sun.current) {
      sun.current.color.lerpColors(g0.sunC, g1.sunC, t)
      sun.current.intensity = THREE.MathUtils.lerp(g0.sunI, g1.sunI, t) * lit
    }
    if (hemi.current) {
      hemi.current.intensity = THREE.MathUtils.lerp(BLIND_HEMI, THREE.MathUtils.lerp(g0.hemi, g1.hemi, t), lit)
      hemi.current.color.copy(tmp.copy(bg).offsetHSL(0, 0, 0.1))
    }
  })

  return (
    <>
      <hemisphereLight ref={hemi} args={['#d8c6a4', '#3a2a1c', 1]} />
      <directionalLight
        ref={sun}
        position={[120, 90, 60]}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-150}
        shadow-camera-right={150}
        shadow-camera-top={150}
        shadow-camera-bottom={-150}
        shadow-camera-far={400}
        shadow-bias={-0.0005}
        shadow-normalBias={0.3}
      />
    </>
  )
}
