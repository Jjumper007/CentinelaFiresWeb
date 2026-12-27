import { ImprovedNoise } from 'three/examples/jsm/math/ImprovedNoise.js'

const noise = new ImprovedNoise()

/** Zona con vegetación y fuego. */
export const TERRAIN_SIZE = 260
/** La malla llega más lejos para que el borde se pierda en la niebla. */
export const TERRAIN_MESH_SIZE = 640
export const TERRAIN_SEGMENTS = 260
/**
 * Lado (m) del centro del valle que tiene una textura de suelo propia, con más
 * detalle. Tiene que coincidir con CENTRE de rawBlender/scripts/fotoreal/terreno.py.
 */
export const TERRAIN_CENTRE_SIZE = 320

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
 * Relieve natural: lomas suaves de penillanura extremeña con una sierra
 * al fondo (-z) y un valle que cruza en diagonal.
 */
function naturalHeight(x: number, z: number) {
  const hills = fbm(x * 0.012, z * 0.012, 5) * 14
  const sierra = Math.max(0, -z - 30) * 0.22 * (0.6 + 0.4 * fbm(x * 0.02, z * 0.02, 3, 5))
  const valley = Math.exp(-(((x * 0.6 + z * 0.8 - 10) / 18) ** 2)) * -6
  return hills + sierra + valley
}

/**
 * Rellano donde está el bombero: Blender lo animó sobre suelo plano, así que
 * la ladera se aplana bajo sus pies y recupera su forma unos metros más allá.
 */
export const PAD = { x: -20, z: -79, flat: 4, blend: 10 }
const PAD_Y = naturalHeight(PAD.x, PAD.z)

/** Altura del terreno. Es la única fuente: la usan la web y el horneado de Blender. */
export function heightAt(x: number, z: number) {
  const h = naturalHeight(x, z)
  const d = Math.hypot(x - PAD.x, z - PAD.z)
  if (d >= PAD.blend) return h
  const t = Math.min(1, Math.max(0, (d - PAD.flat) / (PAD.blend - PAD.flat)))
  return PAD_Y + (h - PAD_Y) * t * t * (3 - 2 * t)
}

/**
 * Sol de la escena (hacia dónde está, sin normalizar). Las sombras del suelo
 * están horneadas con esta dirección: si se cambia, hay que volver a hornear.
 */
export const SUN_POSITION: [number, number, number] = [120, 66, 60]

