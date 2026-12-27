import { arrivalHours } from './fireFront'
import { quality } from './quality'
import { TERRAIN_MESH_SIZE, TERRAIN_SIZE, heightAt } from './terrain'

/**
 * El suelo tal como lo dibuja la malla: altura y hora de llegada del fuego en
 * cada vértice. La malla del terreno se construye con estos datos y la hierba
 * los lee como textura, así que las briznas pisan exactamente los triángulos
 * del suelo y arden a la vez que él.
 *
 * El vértice (ix, iz) está en x = −mitad + ix·celda, z = −mitad + iz·celda, y
 * ocupa los floats [2·i, 2·i + 1] con i = iz·(n + 1) + ix: el mismo orden que
 * los vértices de un PlaneGeometry tumbado.
 */
export type GroundField = { n: number; cell: number; half: number; data: Float32Array }

let cache: GroundField | null = null

export function groundField(): GroundField {
  if (cache) return cache
  const n = quality.terrainSegments
  const half = TERRAIN_MESH_SIZE / 2
  const cell = TERRAIN_MESH_SIZE / n
  const data = new Float32Array((n + 1) * (n + 1) * 2)
  let k = 0
  for (let iz = 0; iz <= n; iz++) {
    const z = -half + iz * cell
    for (let ix = 0; ix <= n; ix++) {
      const x = -half + ix * cell
      // Fuera de la zona de vegetación el fuego se frena mucho: no arde el mundo entero.
      const outside = Math.max(0, Math.max(Math.abs(x), Math.abs(z)) - TERRAIN_SIZE / 2)
      data[k++] = heightAt(x, z)
      data[k++] = arrivalHours(x, z) + outside * 0.4
    }
  }
  cache = { n, cell, half, data }
  return cache
}

/** Altura del suelo en (x, z), sobre los mismos triángulos que dibuja la malla. */
export function groundHeight(x: number, z: number) {
  const { n, cell, half, data } = groundField()
  const gx = (x + half) / cell
  const gz = (z + half) / cell
  const ix = Math.min(n - 1, Math.max(0, Math.floor(gx)))
  const iz = Math.min(n - 1, Math.max(0, Math.floor(gz)))
  const fx = Math.min(1, Math.max(0, gx - ix))
  const fz = Math.min(1, Math.max(0, gz - iz))
  const at = (i: number, j: number) => data[(j * (n + 1) + i) * 2]
  const a = at(ix, iz)
  const b = at(ix, iz + 1)
  const c = at(ix + 1, iz + 1)
  const d = at(ix + 1, iz)
  // La diagonal de cada cuadro va de b a d, como en PlaneGeometry.
  return fx + fz < 1 ? a + fx * (d - a) + fz * (b - a) : c + (1 - fx) * (b - c) + (1 - fz) * (d - c)
}
