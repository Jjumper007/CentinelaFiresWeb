import { useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { scroll } from '../store'

/**
 * Gradación de color de toda la historia: calima de amanecer → humo → noche
 * de datos. El cielo, la niebla y las luces cambian juntos con el scroll.
 */
const GRADE = [
  { at: 0.0, sky: '#d8c6a4', sun: '#fff1d6', sunI: 2.6, hemi: 1.1, fogFar: 420 },
  { at: 0.18, sky: '#c79c74', sun: '#ffd2a0', sunI: 2.2, hemi: 0.9, fogFar: 360 },
  { at: 0.38, sky: '#7a4029', sun: '#ff9a5a', sunI: 1.4, hemi: 0.55, fogFar: 260 },
  { at: 0.58, sky: '#2b1610', sun: '#ff7a3a', sunI: 0.7, hemi: 0.3, fogFar: 320 },
  { at: 0.78, sky: '#0a0c10', sun: '#8fb4ff', sunI: 0.35, hemi: 0.18, fogFar: 520 },
  { at: 1.0, sky: '#06070a', sun: '#8fb4ff', sunI: 0.3, hemi: 0.15, fogFar: 600 },
].map((g) => ({ ...g, skyC: new THREE.Color(g.sky), sunC: new THREE.Color(g.sun) }))

export function Atmosphere() {
  const scene = useThree((s) => s.scene)
  const sun = useRef<THREE.DirectionalLight>(null)
  const hemi = useRef<THREE.HemisphereLight>(null)
  const { fog, bg, tmp } = useMemo(() => {
    const bg = new THREE.Color(GRADE[0].sky)
    return { fog: new THREE.Fog(bg, 60, GRADE[0].fogFar), bg, tmp: new THREE.Color() }
  }, [])

  useLayoutEffect(() => {
    scene.background = bg
    scene.fog = fog
    return () => {
      scene.background = null
      scene.fog = null
    }
  }, [scene, bg, fog])

  useFrame(() => {
    const p = scroll.smooth
    let i = 0
    while (i < GRADE.length - 2 && p > GRADE[i + 1].at) i++
    const g0 = GRADE[i]
    const g1 = GRADE[i + 1]
    const t = THREE.MathUtils.smoothstep(p, g0.at, g1.at)

    bg.lerpColors(g0.skyC, g1.skyC, t)
    fog.color.copy(bg)
    fog.far = THREE.MathUtils.lerp(g0.fogFar, g1.fogFar, t)
    if (sun.current) {
      sun.current.color.lerpColors(g0.sunC, g1.sunC, t)
      sun.current.intensity = THREE.MathUtils.lerp(g0.sunI, g1.sunI, t)
    }
    if (hemi.current) {
      hemi.current.intensity = THREE.MathUtils.lerp(g0.hemi, g1.hemi, t)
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
      />
    </>
  )
}
