import { fbm } from './terrain'

/**
 * Frente de llama simplificado, inspirado en el motor de Centinela:
 * elipse de Anderson (1983) con el foco de ignición en el foco trasero.
 *
 * Una elipse que crece linealmente con el tiempo (semiejes a·t y b·t, foco a
 * c·t del centro) alcanza un punto a distancia r y ángulo θ respecto al viento
 * en el instante  t = (a·r − c·u) / b²,  con u = r·cos θ.
 * En la dirección del viento da t = r / (a + c): la velocidad de cabeza.
 *
 * Esto es estética, no el motor: el motor resuelve tiempo mínimo de llegada
 * sobre una rejilla de 30 m con Rothermel, relieve y 6 escenarios.
 */
export const IGNITION = { x: -78, z: 52 }

/** Dirección hacia la que sopla el viento (hacia donde va el fuego). */
const WIND_ANGLE = -0.55 // rad, en el plano xz
export const WIND = { x: Math.cos(WIND_ANGLE), z: Math.sin(WIND_ANGLE) }

/** Relación largo/ancho (el motor usa la de Anderson con viento en m/s, ×2 desde la v28). */
const LB = 2.6
/** Velocidad de cabeza en unidades de escena por hora. */
const HEAD_SPEED = 17

const A = (HEAD_SPEED * LB) / (LB + Math.sqrt(LB * LB - 1))
const B = A / LB
const C = Math.sqrt(A * A - B * B)

/** Hora de llegada (h) del fuego al punto (x, z). */
export function arrivalHours(x: number, z: number) {
  const dx = x - IGNITION.x
  const dz = z - IGNITION.z
  const r = Math.hypot(dx, dz)
  const u = dx * WIND.x + dz * WIND.z
  const t = (A * r - C * u) / (B * B)
  // Heterogeneidad del combustible: el frente no es una elipse perfecta.
  const fuel = 1 + 0.38 * fbm(x * 0.035, z * 0.035, 3, 42)
  return t * fuel
}
