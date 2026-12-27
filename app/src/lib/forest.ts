import { FF_POS, inClearing } from './shot'
import { TERRAIN_SIZE, fbm, heightAt } from './terrain'

/**
 * Dónde está cada planta y cada roca. Es determinista y es la única fuente:
 * la web dibuja estas posiciones y Blender hornea con ellas las sombras del
 * suelo (scripts/export-world.mjs), así que tienen que coincidir.
 */
export type SpeciesKey = 'encina' | 'pino' | 'jara' | 'retama' | 'roca' | 'pasto'

export type Plant = { x: number; y: number; z: number; scale: number; rot: number; seed: number }

type Rule = {
  key: SpeciesKey
  count: number
  /** Densidad 0–1 en (x, z, altura). */
  density: (x: number, z: number, y: number) => number
  scale: [number, number]
  /** Separación mínima con las plantas grandes (m). */
  spacing: number
  /** Solo se reparte a esta distancia del bombero (m). */
  nearFirefighter?: number
  /** Puede crecer dentro del claro del bombero (hierba). */
  inClearing?: boolean
}

const smooth = (v: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

const RULES: Rule[] = [
  {
    // Dehesa: encinas sueltas en lo llano y en la falda.
    key: 'encina',
    count: 780,
    density: (x, z, y) => (1 - smooth(y, 8, 14)) * (0.3 + 0.6 * fbm(x * 0.02, z * 0.02, 2, 3)),
    scale: [0.75, 1.25],
    spacing: 4.2,
  },
  {
    // Pinar en la sierra.
    key: 'pino',
    count: 950,
    density: (x, z, y) => smooth(y, 5, 12) * (0.6 + 0.4 * fbm(x * 0.04, z * 0.04, 2, 7)),
    scale: [0.7, 1.2],
    spacing: 2.7,
  },
  {
    key: 'jara',
    count: 1700,
    density: (x, z) => 0.15 + 0.7 * Math.max(0, fbm(x * 0.03, z * 0.03, 3, 11)),
    scale: [0.7, 1.35],
    spacing: 0,
  },
  {
    key: 'retama',
    count: 700,
    density: (x, z) => 0.1 + 0.7 * Math.max(0, fbm(x * 0.025, z * 0.025, 3, 23)),
    scale: [0.8, 1.4],
    spacing: 0,
  },
  {
    // Berrocal: granito suelto, más en las laderas.
    key: 'roca',
    count: 420,
    density: (x, z, y) => 0.08 + 0.5 * Math.max(0, fbm(x * 0.045, z * 0.045, 3, 31)) + 0.3 * smooth(y, 8, 20),
    scale: [0.5, 1.8],
    spacing: 0,
  },
  {
    // Matas de pasto seco: solo donde la cámara baja a la altura de los ojos.
    key: 'pasto',
    count: 2600,
    density: (x, z) => 0.45 + 0.5 * fbm(x * 0.18, z * 0.18, 2, 41),
    scale: [0.7, 1.5],
    spacing: 0,
    nearFirefighter: 46,
    inClearing: true,
  },
]

let cache: Record<SpeciesKey, Plant[]> | null = null

/** Muestreo por rechazo con semilla fija: la escena es siempre la misma. */
export function forest(): Record<SpeciesKey, Plant[]> {
  if (cache) return cache
  const out = {} as Record<SpeciesKey, Plant[]>
  const half = TERRAIN_SIZE / 2 - 6
  // Rejilla para no plantar un árbol dentro de otro.
  const cell = 5
  const grid = new Map<number, Plant[]>()
  const keyOf = (x: number, z: number) => Math.floor(x / cell) * 4096 + Math.floor(z / cell)
  const crowded = (x: number, z: number, d: number) => {
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const list = grid.get(keyOf(x + i * cell, z + j * cell))
        if (list) for (const p of list) if (Math.hypot(p.x - x, p.z - z) < d) return true
      }
    return false
  }

  RULES.forEach((rule, index) => {
    let state = 1234 + index * 999
    const rand = () => (state = (state * 16807) % 2147483647) / 2147483647
    const plants: Plant[] = []
    let guard = 0
    while (plants.length < rule.count && guard++ < rule.count * 60) {
      let x: number
      let z: number
      if (rule.nearFirefighter) {
        const r = Math.sqrt(rand()) * rule.nearFirefighter
        const a = rand() * Math.PI * 2
        x = FF_POS.x + Math.cos(a) * r
        z = FF_POS.z + Math.sin(a) * r
      } else {
        x = (rand() * 2 - 1) * half
        z = (rand() * 2 - 1) * half
      }
      const y = heightAt(x, z)
      if (rand() > rule.density(x, z, y)) continue
      if (!rule.inClearing && inClearing(x, z)) continue
      // Nada en el medio metro que pisa.
      if (Math.hypot(x - FF_POS.x, z - FF_POS.z) < 0.7) continue
      if (rule.spacing && crowded(x, z, rule.spacing)) continue
      const plant = { x, y, z, scale: rule.scale[0] + (rule.scale[1] - rule.scale[0]) * rand(), rot: rand() * Math.PI * 2, seed: rand() }
      plants.push(plant)
      if (rule.spacing) {
        const k = keyOf(x, z)
        if (!grid.has(k)) grid.set(k, [])
        grid.get(k)!.push(plant)
      }
    }
    out[rule.key] = plants
  })

  cache = out
  return out
}
