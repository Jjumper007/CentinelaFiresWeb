import * as THREE from 'three'
import { groundHeight } from '../lib/ground'
import { FF_POS, ffPoint } from '../lib/shot'
import { BURST_FRAMES, opening } from '../lib/timeline'
import { ramp } from '../store'

/**
 * La racha de viento del Acto I, la que le echa el fuego encima al bombero.
 * Aquí está su estado, para que todo lo que la nota lea lo mismo: la cortina de
 * fuego (scene/volume), las chispas, la hierba, la ceniza y la luz de las llamas.
 * Lo actualiza CameraRig justo después del reloj del scroll.
 */

/** Ajustes de la racha. Se pueden tocar en caliente (panel de depuración). */
export const gustSettings = {
  /** Viento (m/s) al empezar la llamarada y en su apogeo. */
  wind: [1.5, 6] as [number, number],
  /**
   * Distancia (m) de la cortina de fuego al bombero, al empezar y en su apogeo.
   * Se queda en él: el viento ya lleva las llamas hasta la cámara, que va a su
   * espalda, y con la cortina encima de la cámara solo se vería un color liso.
   */
  distance: [6.2, 0.5] as [number, number],
}

/** El fuego le llega desde 4,3 m por delante y 2 m a su izquierda: donde nace la llama animada en Blender. */
const SOURCE = ffPoint(4.3, -2, 0)

export const gust = {
  /** La llamarada está en marcha. */
  burning: false,
  /** 0 → 1: cuánto ha crecido. */
  amount: 0,
  /** Hacia dónde sopla (x, z), unitario: del fuego al bombero. */
  dir: new THREE.Vector2(FF_POS.x - SOURCE[0], FF_POS.z - SOURCE[2]).normalize(),
  /** Viento en este instante (m/s): va a rachas. */
  speed: 0,
  /** Metros que le quedan a la cortina de fuego para llegar al bombero. */
  ahead: gustSettings.distance[0],
  /** Centro del borde de ataque de la cortina, a ras de suelo. */
  front: new THREE.Vector3(),
  /** Metros que ha recorrido el aire desde que cargó la página. */
  travel: 0,
}

/** Lo mismo, para los shaders: dirección (x, z) y fuerza 0–1, y el recorrido del aire. */
export const gustUniforms = {
  uGust: { value: new THREE.Vector3(gust.dir.x, gust.dir.y, 0) },
  uGustTravel: { value: 0 },
}

export function updateGust(time: number, delta: number) {
  const { clip, frame } = opening
  const { wind, distance } = gustSettings
  gust.burning = clip === 'ciegas' && frame >= BURST_FRAMES[0]
  gust.amount = gust.burning ? ramp(frame, BURST_FRAMES[0], BURST_FRAMES[1]) : 0
  const pulse = 1 + 0.22 * Math.sin(time * 2.3) * Math.sin(time * 1.1 + 0.7)
  gust.speed = THREE.MathUtils.lerp(wind[0], wind[1], gust.amount) * pulse
  gust.ahead = THREE.MathUtils.lerp(distance[0], distance[1], gust.amount)
  gust.front.set(FF_POS.x - gust.dir.x * gust.ahead, 0, FF_POS.z - gust.dir.y * gust.ahead)
  gust.front.y = groundHeight(gust.front.x, gust.front.z)
  gust.travel += gust.speed * Math.min(delta, 1 / 30)

  gustUniforms.uGust.value.set(gust.dir.x, gust.dir.y, gust.amount)
  gustUniforms.uGustTravel.value = gust.travel
}
