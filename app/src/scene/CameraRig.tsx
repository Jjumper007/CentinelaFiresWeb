import { useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useMemo } from 'react'
import * as THREE from 'three'
import { heightAt } from '../lib/terrain'
import { ffPoint } from '../lib/shot'
import { CHAPTER_COUNT, RELAY_S, apertura, opening, screenLevelWeight, updateOpening } from '../lib/timeline'
import { ramp, scroll } from '../store'
import { AIR_LAYER } from './BlindAir'
import { updateGust } from './gust'

type Vec = [number, number, number]

const FIRE_CENTRE: Vec = [33, 0, -16]

/**
 * Plano de cámara del Acto III, por pantallas de scroll. Los Actos I y II los
 * lleva la cámara animada en Blender; la primera clave es su último fotograma
 * (`relevo_camara` de apertura_eventos.json), así que el relevo no se nota.
 */
const KEYS: { s: number; pos: Vec; look: Vec }[] = [
  { s: RELAY_S, pos: ffPoint(-3, 1.5, 2.4), look: ffPoint(40, 0, -4) },
  { s: 7, pos: ffPoint(-24, 12, 20), look: FIRE_CENTRE }, // nos elevamos a su espalda
  { s: 8, pos: ffPoint(-62, 34, 62), look: FIRE_CENTRE }, // el incendio entero
  { s: 9, pos: [60, 95, 80], look: [10, 0, -10] }, // el modelo
  { s: 10, pos: [10, 200, 30], look: [5, 0, -5] }, // cenital: el mapa
  { s: 11.3, pos: [12, 186, 18], look: [5, 0, -5] },
  { s: CHAPTER_COUNT - 1, pos: ffPoint(-24, 9, 10), look: ffPoint(10, 0, 1.5) }, // de vuelta a él, de espaldas al fuego
]

const FOV_WEB = 40
/** La focal de la cámara de Blender (apertura_eventos.json). */
const FOV_CLIP = 52
const NEAR_CLIP = 0.1
const NEAR_WEB = 0.5
/** Por debajo de esta proporción se abre el objetivo para que quepa la tableta en vertical. */
const MIN_ASPECT = 1.1

const v = new THREE.Vector3()
const look = new THREE.Vector3()
const a = new THREE.Vector3()
const b = new THREE.Vector3()
const fwd = new THREE.Vector3()
const scale = new THREE.Vector3()
const left = new THREE.Vector3()
const right = new THREE.Vector3()

function sample(s: number, field: 'pos' | 'look', out: THREE.Vector3) {
  let i = 0
  while (i < KEYS.length - 2 && s > KEYS[i + 1].s) i++
  const k0 = KEYS[i]
  const k1 = KEYS[i + 1]
  const t = THREE.MathUtils.smootherstep(s, k0.s, k1.s)
  return out.lerpVectors(a.fromArray(k0[field]), b.fromArray(k1[field]), t)
}

function setLens(camera: THREE.PerspectiveCamera, fov: number, near: number) {
  if (camera.near !== near || Math.abs(camera.fov - fov) > 0.01) {
    camera.near = near
    camera.fov = fov
    camera.updateProjectionMatrix()
  }
  camera.updateMatrixWorld()
}

/**
 * Durante el primer plano la cámara cae a 42° y la tableta sale inclinada. Como
 * ahí no se ve el horizonte, se gira la cámara para dejar el mapa casi a nivel.
 */
function levelScreen(camera: THREE.PerspectiveCamera, aspect: number) {
  const weight = screenLevelWeight()
  if (weight <= 0 || !apertura.screen) return
  const screen = apertura.screen
  screen.updateWorldMatrix(true, false)
  left.set(-0.15, 0, 0).applyMatrix4(screen.matrixWorld).project(camera)
  right.set(0.15, 0, 0).applyMatrix4(screen.matrixWorld).project(camera)
  const angle = Math.atan2(right.y - left.y, (right.x - left.x) * aspect)
  camera.rotateZ(angle * weight * 0.9)
  camera.updateMatrixWorld()
}

export function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const target = useMemo(() => new THREE.Vector3(), [])

  useLayoutEffect(() => {
    camera.layers.enable(AIR_LAYER)
  }, [camera])

  // El reloj va primero: todo lo demás lee `opening` en este mismo fotograma.
  useFrame((state, delta) => {
    const goal = scroll.override >= 0 ? scroll.override : scroll.progress
    // Hasta el primer gesto no hay nada que amortiguar: la escena arranca donde está la página.
    scroll.smooth = scroll.settled ? THREE.MathUtils.damp(scroll.smooth, goal, 3, Math.min(delta, 0.1)) : goal
    updateOpening(scroll.smooth)
    updateGust(state.clock.elapsedTime, delta)
  }, -3)

  useFrame((state, delta) => {
    const { s, usesClipCamera } = opening
    const aspect = size.width / size.height
    const clipFov =
      aspect >= MIN_ASPECT
        ? FOV_CLIP
        : THREE.MathUtils.radToDeg(2 * Math.atan((Math.tan(THREE.MathUtils.degToRad(FOV_CLIP / 2)) * MIN_ASPECT) / aspect))

    if (usesClipCamera && apertura.camera) {
      const node = apertura.camera
      node.updateWorldMatrix(true, false)
      node.matrixWorld.decompose(camera.position, camera.quaternion, scale)
      camera.getWorldDirection(fwd)
      // Mantiene el relevo continuo: la web parte de donde mira la animación.
      target.copy(camera.position).addScaledVector(fwd, 43)
      setLens(camera, clipFov, NEAR_CLIP)
      levelScreen(camera, aspect)
      return
    }

    sample(s, 'pos', v)
    sample(s, 'look', look)

    // Paralaje con el ratón: entra despacio tras el relevo.
    const k = ramp(s, RELAY_S, RELAY_S + 0.8)
    v.x += state.pointer.x * 4 * k
    v.y += state.pointer.y * 2 * k
    if (s > RELAY_S + 0.4) v.y = Math.max(v.y, heightAt(v.x, v.z) + 1.2)

    const follow = scroll.settled ? 1 - Math.exp(-6 * delta) : 1
    camera.position.lerp(v, follow)
    target.lerp(look, follow)
    camera.lookAt(target)
    setLens(camera, THREE.MathUtils.lerp(clipFov, FOV_WEB, ramp(s, RELAY_S, RELAY_S + 1)), NEAR_WEB)
  }, -1)

  return null
}
