// Convierte lo que sale de Blender y los escaneos de Poly Haven en texturas para
// la web, con una variante por nivel de dispositivo.
// Uso: npm run assets
//
// Entra:  rawBlender/horneado/*.png  ·  rawBlender/texturas/polyhaven/**
// Sale:   app/public/textures/*
import { copyFile, mkdir, stat } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const APP = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const BAKED = resolve(APP, '../rawBlender/horneado')
const PH = resolve(APP, '../rawBlender/texturas/polyhaven')
const OUT = resolve(APP, 'public/textures')
await mkdir(OUT, { recursive: true })
sharp.cache(false)

let total = 0
async function report(file) {
  const { size } = await stat(file)
  total += size
  console.log(`${(size / 1024).toFixed(0).padStart(6)} KB  ${file.replace(OUT, '').slice(1)}`)
}

const ph = (id, map) => `${PH}/${id}/${id}_${map}_2k.jpg`
const big = { limitInputPixels: false }

/** Color: WebP con pérdida. `gain` multiplica cada canal (para llevar un render a su tono). */
async function color(src, name, sizes, quality = 82, gain = null) {
  for (const [tag, size] of Object.entries(sizes)) {
    const file = `${OUT}/${name}_${tag}.webp`
    let img = sharp(src, big).removeAlpha().resize(size, size, { fit: 'fill' })
    if (gain) img = img.linear(gain, [0, 0, 0])
    await img.webp({ quality, effort: 5 }).toFile(file)
    await report(file)
  }
}

/** Normales: WebP de más calidad y sin submuestreo agresivo. */
async function normal(src, name, sizes) {
  for (const [tag, size] of Object.entries(sizes)) {
    const file = `${OUT}/${name}_${tag}.webp`
    await sharp(src, big).resize(size, size).webp({ quality: 90, smartSubsample: true, effort: 5 }).toFile(file)
    await report(file)
  }
}

/**
 * Detalle del suelo: el escaneo dividido por su color medio y centrado en 0,5.
 * En el shader multiplica al color horneado (×2), así aporta grano sin cambiar el tono.
 */
async function detail(src, name, sizes) {
  const { channels } = await sharp(src).stats()
  const gain = channels.slice(0, 3).map((c) => 127.5 / c.mean)
  for (const [tag, size] of Object.entries(sizes)) {
    const file = `${OUT}/${name}_${tag}.webp`
    await sharp(src).resize(size, size).linear(gain, [0, 0, 0]).webp({ quality: 84, effort: 5 }).toFile(file)
    await report(file)
  }
}

/** Luz horneada del terreno: R = oclusión (cielo visible), G = sol (1 = le da el sol). */
async function terrainLight(sizes) {
  for (const [tag, size] of Object.entries(sizes)) {
    const grey = (f) => sharp(`${BAKED}/${f}`, big).resize(size, size).extractChannel(0).raw().toBuffer()
    const [ao, sun] = await Promise.all([grey('terreno_ao.png'), grey('terreno_sol.png')])
    const rgb = Buffer.alloc(size * size * 3, 128)
    for (let i = 0; i < size * size; i++) {
      rgb[i * 3] = ao[i]
      rgb[i * 3 + 1] = sun[i]
    }
    const file = `${OUT}/terrain_light_${tag}.jpg`
    await sharp(rgb, { raw: { width: size, height: size, channels: 3 }, ...big })
      .jpeg({ quality: 88, chromaSubsampling: '4:4:4', mozjpeg: true })
      .toFile(file)
    await report(file)
  }
}

/** Atlas de la vegetación: color con transparencia. */
async function flora(sizes) {
  for (const [tag, width] of Object.entries(sizes)) {
    const file = `${OUT}/flora_${tag}.webp`
    await sharp(`${BAKED}/flora_atlas.png`).resize(width, width / 2).webp({ quality: 86, alphaQuality: 92, effort: 5 }).toFile(file)
    await report(file)
  }
}

const TERRAIN = { '4k': 4096, '2k': 2048, '1k': 1024 }
const DETAIL = { hi: 1024, lo: 512 }

// El suelo es una foto cenital hecha con luz de cielo: las matas se dan sombra y
// sale algo oscura y verdosa. Se sube al tono de paja de un agosto extremeño.
const GROUND_GAIN = [1.19, 1.13, 1.06]
// Todo el valle (640 m) y, con más detalle, el centro (320 m), donde pasa todo.
await color(`${BAKED}/terreno_cenital.png`, 'terrain_albedo', { '2k': 2048, '1k': 1024 }, 84, GROUND_GAIN)
await color(`${BAKED}/terreno_cenital_centro.png`, 'terrain_centre', { '4k': 4096, '2k': 2048 }, 84, GROUND_GAIN)
await terrainLight(TERRAIN)
await flora({ hi: 4096, lo: 2048 })

await detail(ph('park_dirt', 'Diffuse'), 'ground_detail', DETAIL)
await normal(ph('park_dirt', 'nor_gl'), 'ground_normal', DETAIL)
await color(ph('burned_ground_01', 'Diffuse'), 'burnt_color', DETAIL)
await normal(ph('burned_ground_01', 'nor_gl'), 'burnt_normal', DETAIL)
await color(ph('rock_boulder_dry', 'Diffuse'), 'rock_color', DETAIL)
await normal(ph('rock_boulder_dry', 'nor_gl'), 'rock_normal', DETAIL)
await normal(ph('denim_fabric', 'nor_gl'), 'fabric_normal', { hi: 512 })

// Secuencias de humo (con transparencia) y de llamas (sobre negro), 8×8 fotogramas.
for (const [tag, size] of Object.entries({ hi: 2048, lo: 1024 })) {
  const smoke = `${OUT}/smoke_${tag}.webp`
  await sharp(`${BAKED}/humo_flip.png`).resize(size, size).webp({ quality: 82, alphaQuality: 88, effort: 5 }).toFile(smoke)
  await report(smoke)
  const fire = `${OUT}/fire_${tag}.webp`
  await sharp(`${BAKED}/fuego_flip.png`).removeAlpha().resize(size, size).webp({ quality: 84, effort: 5 }).toFile(fire)
  await report(fire)
}

await copyFile(`${PH}/hdri/kloofendal_48d_partly_cloudy_puresky_1k.hdr`, `${OUT}/sky_1k.hdr`)
await report(`${OUT}/sky_1k.hdr`)
console.log(`total ${(total / 1048576).toFixed(1)} MB (todas las variantes)`)
