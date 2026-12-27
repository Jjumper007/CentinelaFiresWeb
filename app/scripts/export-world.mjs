// Exporta el mundo de la web (relieve, bosque, bombero, sol) para Blender.
// Uso: node scripts/export-world.mjs
// Blender hornea con estos datos el color y las sombras del suelo, así que hay
// que volver a ejecutarlo (y a hornear) si cambian lib/terrain.ts o lib/forest.ts.
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const APP = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = resolve(APP, '../rawBlender/datos')
/** Un punto de altura por metro. */
const N = 641

const server = await createServer({ root: APP, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
try {
  const terrain = await server.ssrLoadModule('/src/lib/terrain.ts')
  const shot = await server.ssrLoadModule('/src/lib/shot.ts')
  const { forest } = await server.ssrLoadModule('/src/lib/forest.ts')

  const size = terrain.TERRAIN_MESH_SIZE
  const heights = new Float32Array(N * N)
  for (let j = 0; j < N; j++) {
    const z = -size / 2 + (j / (N - 1)) * size
    for (let i = 0; i < N; i++) {
      const x = -size / 2 + (i / (N - 1)) * size
      heights[j * N + i] = terrain.heightAt(x, z)
    }
  }

  const species = {}
  let total = 0
  for (const [key, plants] of Object.entries(forest())) {
    species[key] = plants.map((p) => [p.x, p.y, p.z, p.scale, p.rot, p.seed].map((v) => +v.toFixed(4)))
    total += plants.length
    console.log(`${key.padEnd(8)} ${plants.length}`)
  }

  await mkdir(OUT, { recursive: true })
  await writeFile(`${OUT}/altura.f32`, Buffer.from(heights.buffer))
  await writeFile(
    `${OUT}/mundo.json`,
    JSON.stringify({
      // Ejes de three.js: y hacia arriba. altura.f32 va por filas de z creciente.
      size,
      n: N,
      forestSize: terrain.TERRAIN_SIZE,
      ff: { x: shot.FF_POS.x, y: shot.FF_POS.y, z: shot.FF_POS.z, yaw: shot.FF_YAW },
      sun: terrain.SUN_POSITION,
      species,
    }),
  )
  let min = Infinity
  let max = -Infinity
  for (const h of heights) {
    if (h < min) min = h
    if (h > max) max = h
  }
  console.log(`relieve ${N}×${N}, de ${min.toFixed(1)} a ${max.toFixed(1)} m · ${total} elementos · bombero a ${shot.FF_POS.y.toFixed(2)} m`)
} finally {
  await server.close()
}
