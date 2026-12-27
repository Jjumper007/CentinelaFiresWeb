import { useGLTF, useTexture } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import { arrivalHours } from '../lib/fireFront'
import { type Plant, type SpeciesKey, forest } from '../lib/forest'
import { quality, textures } from '../lib/quality'
import { air } from './air'
import { fireUniforms } from './fireMaterial'

const MODEL = `${import.meta.env.BASE_URL}models/flora.glb`

/** Por debajo de esta distancia (m) se dibuja el modelo con detalle. */
const NEAR: Record<SpeciesKey, number> = { encina: 85, pino: 85, jara: 45, retama: 45, roca: 45, pasto: 42 }

/**
 * Un grupo de plantas iguales con dos niveles de detalle. Cada planta está en
 * uno de los dos InstancedMesh según su distancia a la cámara; pasarla de uno
 * a otro es copiar su matriz, así que se puede rehacer el reparto a menudo.
 */
class Batch {
  readonly meshes: THREE.InstancedMesh[] = []
  private readonly matrices: Float32Array
  private readonly data: Float32Array
  private readonly n: number
  private readonly plants: Plant[]
  private readonly nearDistance: number

  constructor(
    plants: Plant[],
    near: THREE.BufferGeometry,
    far: THREE.BufferGeometry | null,
    material: THREE.Material,
    nearDistance: number,
    sink = 0,
  ) {
    this.plants = plants
    this.nearDistance = nearDistance
    this.n = plants.length
    this.matrices = new Float32Array(this.n * 16)
    this.data = new Float32Array(this.n * 4)
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const up = new THREE.Vector3(0, 1, 0)
    const p = new THREE.Vector3()
    const s = new THREE.Vector3()
    plants.forEach((plant, i) => {
      q.setFromAxisAngle(up, plant.rot)
      m.compose(p.set(plant.x, plant.y - sink * plant.scale, plant.z), q, s.setScalar(plant.scale))
      m.toArray(this.matrices, i * 16)
      this.data.set([arrivalHours(plant.x, plant.z), plant.seed, plant.scale, 0], i * 4)
    })
    for (const source of [near, far]) {
      if (!source) continue
      const g = source.clone()
      // El segundo UV del GLB lleva datos (oclusión y viento), no coordenadas de textura.
      g.setAttribute('aFx', g.getAttribute('uv1'))
      g.deleteAttribute('uv1')
      g.setAttribute('aInst', new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, this.n) * 4), 4))
      const mesh = new THREE.InstancedMesh(g, material, Math.max(1, this.n))
      mesh.count = 0
      mesh.frustumCulled = false
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      this.meshes.push(mesh)
    }
  }

  /** Reparte las plantas entre los dos niveles según la distancia a (x, z). */
  update(x: number, z: number, scale: number) {
    const near2 = (this.nearDistance * scale) ** 2
    const [a, b] = this.meshes
    const only = this.meshes.length === 1
    let na = 0
    let nb = 0
    for (let i = 0; i < this.n; i++) {
      const p = this.plants[i]
      const d2 = (p.x - x) ** 2 + (p.z - z) ** 2
      const target = d2 < near2 ? a : only ? null : b
      if (!target) continue
      const k = target === a ? na++ : nb++
      target.instanceMatrix.array.set(this.matrices.subarray(i * 16, i * 16 + 16), k * 16)
      ;(target.geometry.getAttribute('aInst').array as Float32Array).set(this.data.subarray(i * 4, i * 4 + 4), k * 4)
    }
    for (const [mesh, count] of [[a, na], [b, nb]] as const) {
      if (!mesh) continue
      mesh.count = count
      mesh.instanceMatrix.needsUpdate = true
      mesh.geometry.getAttribute('aInst').needsUpdate = true
    }
  }
}

const SHARED_VERTEX = /* glsl */ `
  attribute vec4 aInst; // hora de llegada del fuego, semilla, escala
  attribute vec2 aFx;   // oclusión, viento (negativo = madera)
  uniform float uFront;
  uniform float uTime;
  uniform float uWind;
  varying vec3 vFx;
  varying float vSince;
`

/** Hojas, troncos y pasto: un solo material con el atlas de Blender. */
function makeFloraMaterial(atlas: THREE.Texture) {
  const mat = new THREE.MeshStandardMaterial({
    map: atlas,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
    roughness: 0.92,
    metalness: 0,
    envMapIntensity: 0.25,
  })
  mat.alphaToCoverage = quality.msaa > 0

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, air, fireUniforms, { uLeafSunDir: air.uHazeSunDir, uLeafSun: air.uSunColor })

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${SHARED_VERTEX}`)
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        float sway = abs(aFx.y);
        float isLeaf = step(0.0, aFx.y);
        // Vaivén de toda la planta y temblor de las hojas.
        float phase = uTime * 1.3 + aInst.y * 31.0;
        transformed.xz += vec2(sin(phase) + 0.4 * sin(phase * 2.7 + 1.3), cos(phase * 0.8) * 0.6) * uWind * sway;
        transformed += normal * sin(uTime * 4.6 + position.x * 3.1 + position.y * 2.3 + aInst.y * 17.0) * 0.03 * isLeaf * sway;
        vFx = vec3(aFx.x, isLeaf, aInst.y);
        vSince = uFront - aInst.x;`,
      )

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        uniform float uTime;
        uniform float uBurn;
        uniform vec3 uLeafSunDir;
        uniform vec3 uLeafSun;
        varying vec3 vFx;
        varying float vSince;
        float leafCell = 0.0;
        float burntLeaf = 0.0;`,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `#include <map_fragment>
        float leaf = vFx.y;
        // Oclusión de la copa y un tono distinto por planta.
        vec3 tint = mix(vec3(0.78, 0.84, 0.76), vec3(1.08, 1.05, 0.9), vFx.z);
        diffuseColor.rgb *= vFx.x * mix(vec3(1.0), tint, leaf);

        // Al llegar el frente las hojas se soflaman; después se carbonizan y caen.
        float lum = dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2));
        float scorch = smoothstep(-0.06, 0.03, vSince);
        burntLeaf = smoothstep(0.03, uBurn * 0.55, vSince);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.36, 0.14) * lum * 2.2, scorch * leaf);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.026, 0.024) + lum * 0.12, burntLeaf * mix(0.9, 0.8, leaf));
        leafCell = fract(sin(dot(floor(vMapUv * vec2(96.0, 48.0)), vec2(12.9898, 78.233))) * 43758.5453);
        if (leaf > 0.5 && leafCell < burntLeaf * 0.9) discard;`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        float burning = smoothstep(0.0, 0.03, vSince) * (1.0 - smoothstep(uBurn * 0.2, uBurn * 0.55, vSince));
        float flick = 0.7 + 0.3 * sin(uTime * 15.0 + vFx.z * 50.0) * sin(uTime * 9.1 + leafCell * 20.0);
        totalEmissiveRadiance += vec3(1.0, 0.3, 0.05) * burning * flick * mix(0.4, 1.7, leafCell);
        // A contraluz las hojas dejan pasar el sol.
        vec3 sunView = normalize((viewMatrix * vec4(uLeafSunDir, 0.0)).xyz);
        float back = pow(max(dot(normalize(vViewPosition), -sunView), 0.0), 3.0);
        totalEmissiveRadiance += diffuseColor.rgb * uLeafSun * back * 0.5 * leaf * (1.0 - burntLeaf);`,
      )
  }
  mat.customProgramCacheKey = () => 'flora'
  return mat
}

function makeRockMaterial(color: THREE.Texture, normal: THREE.Texture) {
  const mat = new THREE.MeshStandardMaterial({ map: color, normalMap: normal, roughness: 0.93, metalness: 0, envMapIntensity: 0.3 })
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, air, fireUniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${SHARED_VERTEX}`)
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        vFx = vec3(aFx.x, 0.0, aInst.y);
        vSince = uFront - aInst.x;`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vFx;\nvarying float vSince;`)
      .replace(
        '#include <map_fragment>',
        /* glsl */ `#include <map_fragment>
        // El granito del escaneo es casi blanco: al sol se quemaba. Se baja a un gris de berrocal.
        diffuseColor.rgb *= vFx.x * mix(0.42, 0.6, vFx.z);
        // El hollín que deja el fuego al pasar.
        diffuseColor.rgb *= mix(1.0, 0.3, smoothstep(0.0, 0.3, vSince) * 0.75);`,
      )
  }
  mat.customProgramCacheKey = () => 'roca'
  return mat
}

/**
 * El bosque: encinas, pinos, jaras, retamas, pasto y rocas. Las posiciones
 * salen de lib/forest.ts, las mismas con las que Blender horneó las sombras.
 */
export function Vegetation() {
  const { nodes } = useGLTF(MODEL, false)
  const [atlas, rockColor, rockNormal] = useTexture([
    textures.file(`flora_${quality.tier === 'high' ? 'hi' : 'lo'}.webp`),
    textures.detail('rock_color'),
    textures.detail('rock_normal'),
  ])

  const batches = useMemo(() => {
    // Las UV de un GLB van con el origen arriba.
    atlas.flipY = false
    atlas.colorSpace = THREE.SRGBColorSpace
    atlas.anisotropy = quality.anisotropy
    rockColor.colorSpace = THREE.SRGBColorSpace
    for (const t of [rockColor, rockNormal]) {
      t.flipY = false
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.needsUpdate = true
    }
    atlas.needsUpdate = true

    const flora = makeFloraMaterial(atlas)
    const rock = makeRockMaterial(rockColor, rockNormal)
    const geo = (name: string) => (nodes[name] as THREE.Mesh).geometry
    const all = forest()
    const list: Batch[] = []

    for (const key of ['encina', 'pino', 'jara', 'retama'] as const)
      list.push(new Batch(all[key], geo(`${key}_lod0`), geo(`${key}_lod1`), flora, NEAR[key]))

    const grass = all.pasto.filter((p) => p.seed < quality.grass)
    list.push(new Batch(grass, geo('pasto_lod0'), null, flora, NEAR.pasto))

    'abc'.split('').forEach((variant, i) => {
      const rocks = all.roca.filter((p) => Math.min(2, Math.floor(p.seed * 3)) === i)
      list.push(new Batch(rocks, geo(`roca_${variant}_lod0`), geo(`roca_${variant}_lod1`), rock, NEAR.roca, 0.1))
    })
    return list
  }, [nodes, atlas, rockColor, rockNormal])

  const last = useMemo(() => new THREE.Vector3(1e9, 0, 0), [])

  useFrame(({ camera }) => {
    // Solo se vuelve a repartir cuando la cámara se ha movido unos metros.
    if (Math.hypot(camera.position.x - last.x, camera.position.z - last.z) < 4) return
    last.copy(camera.position)
    for (const b of batches) b.update(camera.position.x, camera.position.z, quality.lodDistance)
  })

  return (
    <group>
      {batches.flatMap((b, i) => b.meshes.map((mesh, j) => <primitive key={`${i}-${j}`} object={mesh} />))}
    </group>
  )
}

useGLTF.preload(MODEL, false)
