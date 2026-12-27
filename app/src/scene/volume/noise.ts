import * as THREE from 'three'

/** Generador con semilla: las texturas salen iguales en cada carga. */
function random(seed: number) {
  let state = seed
  return () => (state = (state * 16807) % 2147483647) / 2147483647
}

/** Ruido de valores que se repite sin costura: `period` celdas por lado de la textura. */
function periodicNoise(size: number, period: number, seed: number) {
  const rand = random(seed)
  const lattice = new Float32Array(period ** 3)
  for (let i = 0; i < lattice.length; i++) lattice[i] = rand()
  const out = new Float32Array(size ** 3)
  // Los pesos de cada eje se calculan una vez: son los mismos en toda la textura.
  const i0 = new Int32Array(size)
  const i1 = new Int32Array(size)
  const w = new Float32Array(size)
  for (let i = 0; i < size; i++) {
    const p = ((i + 0.5) / size) * period
    const f = p - Math.floor(p)
    i0[i] = Math.floor(p) % period
    i1[i] = (i0[i] + 1) % period
    w[i] = f * f * (3 - 2 * f)
  }
  let k = 0
  for (let z = 0; z < size; z++) {
    const z0 = i0[z] * period * period
    const z1 = i1[z] * period * period
    for (let y = 0; y < size; y++) {
      const y0 = i0[y] * period
      const y1 = i1[y] * period
      for (let x = 0; x < size; x++) {
        const x0 = i0[x]
        const x1 = i1[x]
        const wx = w[x]
        const a = lattice[z0 + y0 + x0] * (1 - wx) + lattice[z0 + y0 + x1] * wx
        const b = lattice[z0 + y1 + x0] * (1 - wx) + lattice[z0 + y1 + x1] * wx
        const c = lattice[z1 + y0 + x0] * (1 - wx) + lattice[z1 + y0 + x1] * wx
        const d = lattice[z1 + y1 + x0] * (1 - wx) + lattice[z1 + y1 + x1] * wx
        const ab = a * (1 - w[y]) + b * w[y]
        const cd = c * (1 - w[y]) + d * w[y]
        out[k++] = ab * (1 - w[z]) + cd * w[z]
      }
    }
  }
  return out
}

function fbm(size: number, seed: number) {
  const octaves = [
    { period: 4, weight: 0.55 },
    { period: 8, weight: 0.29 },
    { period: 16, weight: 0.16 },
  ]
  const out = new Float32Array(size ** 3)
  octaves.forEach(({ period, weight }, i) => {
    const layer = periodicNoise(size, period, seed + i * 977)
    for (let k = 0; k < out.length; k++) out[k] += layer[k] * weight
  })
  // Se estira a todo el rango 0–1: sumar octavas lo deja apelmazado en el centro.
  let lo = Infinity
  let hi = -Infinity
  for (let k = 0; k < out.length; k++) {
    lo = Math.min(lo, out[k])
    hi = Math.max(hi, out[k])
  }
  for (let k = 0; k < out.length; k++) out[k] = (out[k] - lo) / (hi - lo)
  return out
}

/**
 * Ruido 3D que se repite, en dos canales independientes (rojo y verde). Da forma
 * al humo en suspensión y el detalle fino a las llamas.
 */
export function smokeNoiseTexture(size = 64) {
  const r = fbm(size, 1234)
  const g = fbm(size, 98765)
  const data = new Uint8Array(size ** 3 * 2)
  for (let k = 0; k < r.length; k++) {
    data[k * 2] = Math.round(r[k] * 255)
    data[k * 2 + 1] = Math.round(g[k] * 255)
  }
  const texture = new THREE.Data3DTexture(data, size, size, size)
  texture.format = THREE.RGFormat
  texture.type = THREE.UnsignedByteType
  texture.minFilter = texture.magFilter = THREE.LinearFilter
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping
  texture.unpackAlignment = 1
  texture.needsUpdate = true
  return texture
}

/**
 * Campo de remolinos que se repite: el rotacional de una suma de ondas, así que
 * no tiene divergencia (el aire gira, no se crea ni se destruye). Guardado en
 * 0–1; el shader lo devuelve a −1…1.
 */
export function curlNoiseTexture(size = 32) {
  const rand = random(4242)
  const waves: { n: number[]; c: number[]; phase: number }[] = []
  for (let i = 0; i < 28; i++) {
    // Vector de onda entero: es lo que hace que la textura se repita.
    const max = i < 10 ? 2 : 4
    const n = [0, 0, 0].map(() => Math.round((rand() * 2 - 1) * max))
    const len = Math.hypot(n[0], n[1], n[2])
    if (len < 1) continue
    const a = [0, 0, 0].map(() => (rand() * 2 - 1) / len)
    // Rotacional de a·sen(2π n·p + fase) = 2π (n × a)·cos(…).
    const c = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]]
    waves.push({ n, c, phase: rand() * Math.PI * 2 })
  }
  const field = new Float32Array(size ** 3 * 3)
  let peak = 0
  let k = 0
  for (let z = 0; z < size; z++)
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        let vx = 0
        let vy = 0
        let vz = 0
        for (const wave of waves) {
          const arg = (2 * Math.PI * (wave.n[0] * (x + 0.5) + wave.n[1] * (y + 0.5) + wave.n[2] * (z + 0.5))) / size + wave.phase
          const cos = Math.cos(arg)
          vx += wave.c[0] * cos
          vy += wave.c[1] * cos
          vz += wave.c[2] * cos
        }
        field[k++] = vx
        field[k++] = vy
        field[k++] = vz
        peak = Math.max(peak, Math.abs(vx), Math.abs(vy), Math.abs(vz))
      }
  const data = new Uint8Array(size ** 3 * 4)
  for (let i = 0; i < size ** 3; i++) {
    data[i * 4] = Math.round((field[i * 3] / peak) * 127.5 + 127.5)
    data[i * 4 + 1] = Math.round((field[i * 3 + 1] / peak) * 127.5 + 127.5)
    data[i * 4 + 2] = Math.round((field[i * 3 + 2] / peak) * 127.5 + 127.5)
    data[i * 4 + 3] = 255
  }
  const texture = new THREE.Data3DTexture(data, size, size, size)
  texture.format = THREE.RGBAFormat
  texture.type = THREE.UnsignedByteType
  texture.minFilter = texture.magFilter = THREE.LinearFilter
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping
  texture.needsUpdate = true
  return texture
}
