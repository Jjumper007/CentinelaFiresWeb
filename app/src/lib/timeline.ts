import type * as THREE from 'three'
import { ramp } from '../store'

/**
 * El guion del scroll. Todo se mide en «pantallas» (s): s = 3 es el momento en
 * que el capítulo 3 llena la ventana. Cada capítulo mide exactamente 100vh, así
 * que progreso = s / (capítulos − 1) en cualquier tamaño de pantalla.
 *
 * Acto I  (0 → 2,9): `ciegas`. Ceniza, frontal, llamarada, fundido a negro.
 * Acto II (3,2 → 6,4): `tablet`. La misma escena; la pantalla devuelve el color.
 * Acto III (6,4 → 13): la cámara pasa a la web y explica lo que hay detrás.
 */
export const CHAPTER_COUNT = 14 // Tiene que coincidir con CHAPTERS de ui/Overlay.tsx
const MAX_S = CHAPTER_COUNT - 1

export const toS = (p: number) => p * MAX_S

/** Tramos de las dos animaciones de Blender, a 30 fps. */
const CIEGAS_END_S = 2.9
const CIEGAS_FRAMES = 240
const TABLET_START_S = 3.2
export const RELAY_S = 6.4
const TABLET_FRAMES = 300

/**
 * Fotogramas de `ciegas` entre los que crece la llamarada. Acaba bastante antes
 * del fundido: hay que ver un rato al bombero envuelto en llamas.
 */
export const BURST_FRAMES = [150, 200] as const
const FADE_OUT = [2.7, 2.95] as const // La llamarada lleva ya un rato llenando el plano
const FADE_IN = [3.35, 3.7] as const
/** Fotograma 150 de `tablet`: se enciende la pantalla. */
const SCREEN_ON_S = TABLET_START_S + (150 / TABLET_FRAMES) * (RELAY_S - TABLET_START_S)
/** La onda de color recorre el cuadro mientras la cámara mira la tableta. */
const WAVE_S = 0.75

/** Hora del incendio mientras vemos la apertura y al final del scroll. */
const FIRE_OPEN_HOURS = 10
export const FIRE_MAX_HOURS = 16

/** Hora de la simulación (h). En la apertura está quieta; luego el scroll es el reloj. */
export function fireHours(p: number) {
  const s = toS(p)
  const t = Math.max(0, (s - RELAY_S) / (MAX_S - RELAY_S))
  return FIRE_OPEN_HOURS + t * (FIRE_MAX_HOURS - FIRE_OPEN_HOURS)
}

/** Estado de la apertura en este fotograma (lo escribe CameraRig, lo leen todos). */
export const opening = {
  s: 0,
  clip: 'ciegas' as 'ciegas' | 'tablet',
  frame: 0,
  /** La cámara la lleva la animación de Blender. */
  usesClipCamera: true,
  /** 1 = negro total. */
  black: 0,
  /** 1 = a ciegas (noche, humo, ceniza); 0 = mundo revelado. */
  blind: 1,
  /** 0 → 1: pantalla de la tableta encendida. */
  screen: 0,
  /** 0 → 1: avance de la onda de color. */
  wave: 0,
  /** 0 → 1: el HUD de datos solo existe cuando hay datos. */
  hud: 0,
}

export function updateOpening(p: number) {
  const s = toS(p)
  const o = opening
  o.s = s
  if (s < TABLET_START_S) {
    o.clip = 'ciegas'
    o.frame = Math.min(1, s / CIEGAS_END_S) * CIEGAS_FRAMES
  } else {
    o.clip = 'tablet'
    o.frame = Math.min(1, (s - TABLET_START_S) / (RELAY_S - TABLET_START_S)) * TABLET_FRAMES
  }
  o.usesClipCamera = s < RELAY_S
  o.black = s < FADE_IN[0] ? ramp(s, FADE_OUT[0], FADE_OUT[1]) : 1 - ramp(s, FADE_IN[0], FADE_IN[1])
  o.screen = ramp(s, SCREEN_ON_S, SCREEN_ON_S + 0.08)
  const w = Math.min(1, Math.max(0, (s - SCREEN_ON_S) / WAVE_S))
  o.wave = w * w
  o.blind = 1 - ramp(s, SCREEN_ON_S, SCREEN_ON_S + WAVE_S + 0.05)
  o.hud = ramp(s, 5.8, 6.6)
}

/** Peso del giro que endereza la pantalla mientras no se ve el horizonte. */
export function screenLevelWeight() {
  if (opening.clip !== 'tablet') return 0
  return ramp(opening.frame, 112, 140) * (1 - ramp(opening.frame, 190, 222))
}

/** Piezas del GLB que necesitan la cámara y el postproceso. */
export const apertura = {
  camera: null as THREE.Object3D | null,
  screen: null as THREE.Object3D | null,
  /** Dónde nace la llamarada del Acto I. */
  flame: null as THREE.Object3D | null,
}
