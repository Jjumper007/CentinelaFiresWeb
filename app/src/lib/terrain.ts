import * as THREE from 'three'
import { ImprovedNoise } from 'three/examples/jsm/math/ImprovedNoise.js'

const noise = new ImprovedNoise()

/** Zona con vegetación y fuego. */
export const TERRAIN_SIZE = 260
/** La malla llega más lejos para que el borde se pierda en la niebla. */
export const TERRAIN_MESH_SIZE = 640
export const TERRAIN_SEGMENTS = 260

/** Ruido fractal (fBm) en [-1, 1] aprox. */
export function fbm(x: number, z: number, octaves = 4, seed = 0) {
  let amp = 1
  let freq = 1
  let sum = 0
  let norm = 0
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise.noise(x * freq, z * freq, seed + i * 17.3)
    norm += amp
    amp *= 0.5
    freq *= 2
  }
  return sum / norm
}

/**
 * Altura del terreno: lomas suaves de penillanura extremeña con una sierra
 * al fondo (-z) y un valle que cruza en diagonal.
 */
export function heightAt(x: number, z: number) {
  const hills = fbm(x * 0.012, z * 0.012, 5) * 14
  const sierra = Math.max(0, -z - 30) * 0.22 * (0.6 + 0.4 * fbm(x * 0.02, z * 0.02, 3, 5))
  const valley = Math.exp(-(((x * 0.6 + z * 0.8 - 10) / 18) ** 2)) * -6
  return hills + sierra + valley
}

// Paleta de verano ibérico: pasto agostado, olivo, monte bajo, roca.
const DRY_GRASS = new THREE.Color('#c9a25e')
const STUBBLE = new THREE.Color('#b08a4a')
const SCRUB = new THREE.Color('#6f6a3a')
const ROCK = new THREE.Color('#7b7266')

/** Color del suelo en un punto. También lo usa el set de Blender para fundirse en sus bordes. */
export function terrainColor(x: number, z: number, y: number, out: THREE.Color) {
  const patch = fbm(x * 0.05, z * 0.05, 2, 9)
  out.copy(patch > 0.1 ? STUBBLE : DRY_GRASS)
  out.lerp(SCRUB, THREE.MathUtils.smoothstep(y, 6, 16))
  out.lerp(ROCK, THREE.MathUtils.smoothstep(y, 22, 34))
  return out
}
