// Descarga materiales e HDRI de Poly Haven (CC0) a rawBlender/texturas/polyhaven.
// Uso: node scripts/polyhaven.mjs
// Los originales no se publican: de ellos salen las texturas de app/public/textures
// (ver scripts/assets.mjs) y los horneados de Blender.
import { mkdir, writeFile, stat } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../../rawBlender/texturas/polyhaven')
const UA = { 'User-Agent': 'centinela-web-dev' }

/** id → mapas que se necesitan (nombres de la API de Poly Haven). */
const TEXTURES = {
  // Suelo
  park_dirt: ['Diffuse', 'nor_gl', 'Rough'], // pasto agostado
  dry_ground_rocks: ['Diffuse', 'nor_gl', 'Rough'], // tierra y caminos
  aerial_grass_rock: ['Diffuse'], // variación a gran escala
  aerial_ground_rock: ['Diffuse'], // laderas pedregosas
  forest_ground_04: ['Diffuse', 'nor_gl'], // suelo bajo las copas
  dry_decay_leaves: ['Diffuse', 'nor_gl'], // hojarasca
  burned_ground_01: ['Diffuse', 'nor_gl', 'Rough'], // lo quemado
  // Roca y corteza
  rock_boulder_dry: ['Diffuse', 'nor_gl', 'Rough'],
  bark_brown_02: ['Diffuse', 'nor_gl'],
  // Tela del uniforme
  denim_fabric: ['nor_gl', 'Rough'],
}
const HDRIS = ['kloofendal_48d_partly_cloudy_puresky']
const RES = '2k'

async function get(url) {
  const r = await fetch(url, { headers: UA })
  if (!r.ok) throw new Error(`${r.status} ${url}`)
  return r
}

async function download(url, file) {
  try {
    const s = await stat(file)
    if (s.size > 0) return console.log(`  ya está   ${file.replace(OUT, '')}`)
  } catch {
    /* no existe */
  }
  const buf = Buffer.from(await (await get(url)).arrayBuffer())
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, buf)
  console.log(`  ${(buf.length / 1048576).toFixed(1).padStart(5)} MB  ${file.replace(OUT, '')}`)
}

for (const [id, maps] of Object.entries(TEXTURES)) {
  let files
  try {
    files = await (await get(`https://api.polyhaven.com/files/${id}`)).json()
  } catch (e) {
    console.log(`${id}: NO EXISTE (${e.message})`)
    continue
  }
  console.log(id)
  for (const map of maps) {
    const entry = files[map]?.[RES]?.jpg
    if (!entry) {
      console.log(`  sin mapa ${map}: ${Object.keys(files).join(', ')}`)
      continue
    }
    await download(entry.url, `${OUT}/${id}/${id}_${map}_${RES}.jpg`)
  }
}

for (const id of HDRIS) {
  const files = await (await get(`https://api.polyhaven.com/files/${id}`)).json()
  console.log(id)
  await download(files.hdri['1k'].hdr.url, `${OUT}/hdri/${id}_1k.hdr`)
}
