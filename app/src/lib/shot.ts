import * as THREE from 'three'
import { heightAt } from './terrain'

/**
 * Dónde está el bombero del plano final y hacia dónde mira.
 *
 * Una loma del flanco norte, en la falda de la sierra (8 m sobre el valle).
 * Al final del scroll (16 h) el frente del flanco le queda a unos 25 m, con la
 * previsión en cian entre él y el fuego, y la vista hacia el incendio está
 * despejada. Elegido con un barrido del terreno: distancia al frente a las
 * 16 h y línea de visión.
 */
const X = -20
const Z = -79
export const FF_POS = new THREE.Vector3(X, heightAt(X, Z), Z)

/** Mira hacia el centro del incendio a las 16 h. */
const FIRE_CENTER = new THREE.Vector3(33, 0, -16)
export const FF_FORWARD = new THREE.Vector3().subVectors(FIRE_CENTER, FF_POS).setY(0).normalize()
/** Su derecha (mirando hacia FF_FORWARD). */
export const FF_RIGHT = new THREE.Vector3(-FF_FORWARD.z, 0, FF_FORWARD.x)
/** rotation.y para que el +z local de un objeto apunte hacia FF_FORWARD. */
export const FF_YAW = Math.atan2(FF_FORWARD.x, FF_FORWARD.z)

/** Punto en el marco del bombero: metros hacia delante, a su derecha y hacia arriba. */
export function ffPoint(forward: number, right: number, up: number): [number, number, number] {
  return [
    FF_POS.x + FF_FORWARD.x * forward + FF_RIGHT.x * right,
    FF_POS.y + up,
    FF_POS.z + FF_FORWARD.z * forward + FF_RIGHT.z * right,
  ]
}

/**
 * ¿Está (x, z) en el claro alrededor del bombero? Se deja sin árboles su
 * sitio, el pasillo por donde baja la cámara y el campo de visión hacia el
 * fuego (como si estuviera en un cortafuegos).
 */
export function inClearing(x: number, z: number) {
  const dx = x - FF_POS.x
  const dz = z - FF_POS.z
  const f = dx * FF_FORWARD.x + dz * FF_FORWARD.z
  const r = dx * FF_RIGHT.x + dz * FF_RIGHT.z
  if (Math.hypot(f, r) < 6) return true
  if (f < 0 && f > -30 && Math.abs(r + f * 0.36) < 5) return true // pasillo de la cámara (detrás y a su derecha)
  if (f > 0 && f < 30 && Math.abs(r) < 3 + f * 0.45) return true // vista hacia el fuego
  return false
}

/** Semilado del escenario de Blender (apertura_set.glb), centrado en el bombero. */
export const SET_HALF = 15

/** Distancia «cuadrada» al bombero en su propio marco: el set es un cuadrado girado con él. */
export function setDistance(x: number, z: number) {
  const dx = x - FF_POS.x
  const dz = z - FF_POS.z
  const f = dx * FF_FORWARD.x + dz * FF_FORWARD.z
  const r = dx * FF_RIGHT.x + dz * FF_RIGHT.z
  return Math.max(Math.abs(f), Math.abs(r))
}

/**
 * Altura del suelo del set respecto a sus pies: sigue la ladera real, salvo la
 * zona que pisa (Blender la animó sobre suelo plano).
 */
export function setDrape(x: number, z: number) {
  const pad = THREE.MathUtils.smoothstep(Math.hypot(x - FF_POS.x, z - FF_POS.z), 3, 6)
  return (heightAt(x, z) - FF_POS.y) * pad
}
