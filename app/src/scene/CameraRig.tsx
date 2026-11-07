import { useFrame, useThree } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import { scroll } from '../store'

/**
 * Plano de cámara por fotogramas clave: en cada punto del scroll, dónde está
 * la cámara y a dónde mira. Entre claves se interpola con suavizado.
 * Es el "guion de cámara" de la experiencia: aquí se edita el montaje.
 */
const KEYS: { at: number; pos: [number, number, number]; look: [number, number, number] }[] = [
  { at: 0.0, pos: [10, 70, 175], look: [0, 4, 0] }, // plano general: la calma
  { at: 0.12, pos: [-40, 22, 105], look: [-78, 4, 52] }, // nos acercamos al foco
  { at: 0.24, pos: [-66, 7, 70], look: [-40, 4, 20] }, // a ras de suelo, con el viento
  { at: 0.42, pos: [-10, 30, 85], look: [10, 0, -10] }, // el frente avanza
  { at: 0.6, pos: [60, 95, 80], look: [10, 0, -10] }, // subimos: el modelo
  { at: 0.8, pos: [10, 200, 30], look: [5, 0, -5] }, // cenital: el mapa
  { at: 1.0, pos: [0, 240, 6], look: [0, 0, 0] },
]

const v = new THREE.Vector3()
const look = new THREE.Vector3()
const a = new THREE.Vector3()
const b = new THREE.Vector3()

function sample(p: number, field: 'pos' | 'look', out: THREE.Vector3) {
  let i = 0
  while (i < KEYS.length - 2 && p > KEYS[i + 1].at) i++
  const k0 = KEYS[i]
  const k1 = KEYS[i + 1]
  const t = THREE.MathUtils.smootherstep(p, k0.at, k1.at)
  return out.lerpVectors(a.fromArray(k0[field]), b.fromArray(k1[field]), t)
}

export function CameraRig() {
  const camera = useThree((s) => s.camera)
  const target = useMemo(() => new THREE.Vector3(), [])

  useFrame((state, delta) => {
    const goal = scroll.override >= 0 ? scroll.override : scroll.progress
    scroll.smooth = THREE.MathUtils.damp(scroll.smooth, goal, 3, Math.min(delta, 0.1))

    sample(scroll.smooth, 'pos', v)
    sample(scroll.smooth, 'look', look)

    // Paralaje con el ratón: pequeño, para que la escena "respire".
    v.x += state.pointer.x * 4
    v.y += state.pointer.y * 2

    camera.position.lerp(v, 1 - Math.exp(-6 * delta))
    target.lerp(look, 1 - Math.exp(-6 * delta))
    camera.lookAt(target)
  })

  return null
}
