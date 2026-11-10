import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { TERRAIN_SIZE, fbm, heightAt } from '../lib/terrain'
import { arrivalHours } from '../lib/fireFront'
import { SET_HALF, inClearing, setDistance } from '../lib/shot'
import { makeFireMaterial } from './fireMaterial'

/** Pieza low poly con un color plano por vértice, lista para fusionar. */
function piece(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation) {
  const g = geo.index ? geo.toNonIndexed() : geo
  const c = new THREE.Color(color)
  const colors = new Float32Array(g.attributes.position.count * 3)
  for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i)
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return g
}

// Encina de dehesa: tronco corto y copa ancha y aplastada.
function encina() {
  const trunk = new THREE.CylinderGeometry(0.18, 0.28, 1.4, 5).translate(0, 0.7, 0)
  const crown = new THREE.IcosahedronGeometry(1.5, 0).scale(1.35, 0.8, 1.35).translate(0, 2.1, 0)
  return mergeGeometries([piece(trunk, '#4a3a2c'), piece(crown, '#3f5a2e')])
}

// Pino de sierra: dos conos apilados.
function pino() {
  const trunk = new THREE.CylinderGeometry(0.12, 0.2, 1.6, 5).translate(0, 0.8, 0)
  const low = new THREE.ConeGeometry(1.2, 2.4, 6).translate(0, 2.4, 0)
  const top = new THREE.ConeGeometry(0.85, 1.9, 6).translate(0, 3.5, 0)
  return mergeGeometries([piece(trunk, '#4a3a2c'), piece(low, '#2f4a33'), piece(top, '#36553a')])
}

// Jara / matorral: un poliedro bajo.
function jara() {
  return piece(new THREE.DodecahedronGeometry(0.7, 0).scale(1.2, 0.7, 1.2).translate(0, 0.35, 0), '#5d6634')
}

type Species = {
  key: string
  geometry: () => THREE.BufferGeometry
  count: number
  /** Densidad 0–1 en (x, z, altura). */
  density: (x: number, z: number, y: number) => number
  scale: [number, number]
}

const SPECIES: Species[] = [
  {
    key: 'encina',
    geometry: encina,
    count: 900,
    density: (x, z, y) => (y < 14 ? 0.35 + 0.5 * fbm(x * 0.02, z * 0.02, 2, 3) : 0),
    scale: [0.8, 1.4],
  },
  {
    key: 'pino',
    geometry: pino,
    count: 1400,
    density: (x, z, y) => THREE.MathUtils.smoothstep(y, 10, 18) * (0.6 + 0.4 * fbm(x * 0.04, z * 0.04, 2, 7)),
    scale: [0.9, 1.6],
  },
  {
    key: 'jara',
    geometry: jara,
    count: 2600,
    density: (x, z) => 0.2 + 0.6 * Math.max(0, fbm(x * 0.03, z * 0.03, 3, 11)),
    scale: [0.6, 1.3],
  },
]

/** Muestreo por rechazo, determinista para que la escena sea siempre la misma. */
function scatter(s: Species, seed: number) {
  let state = seed
  const rand = () => ((state = (state * 16807) % 2147483647) / 2147483647)
  const half = TERRAIN_SIZE / 2 - 6
  const points: { x: number; y: number; z: number; s: number; r: number }[] = []
  let guard = 0
  while (points.length < s.count && guard++ < s.count * 40) {
    const x = (rand() * 2 - 1) * half
    const z = (rand() * 2 - 1) * half
    const y = heightAt(x, z)
    if (rand() > s.density(x, z, y) || inClearing(x, z) || setDistance(x, z) < SET_HALF + 1) continue
    points.push({ x, y, z, s: THREE.MathUtils.lerp(s.scale[0], s.scale[1], rand()), r: rand() * Math.PI * 2 })
  }
  return points
}

function SpeciesMesh({ species, seed }: { species: Species; seed: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const points = useMemo(() => scatter(species, seed), [species, seed])
  const geometry = useMemo(() => {
    const g = species.geometry()
    g.setAttribute(
      'aArrival',
      new THREE.InstancedBufferAttribute(Float32Array.from(points, (p) => arrivalHours(p.x, p.z)), 1),
    )
    return g
  }, [species, points])
  const material = useMemo(
    () => makeFireMaterial({ vertexColors: true, roughness: 0.95 }, { charColor: '#141110', shrink: true, flame: 2.4, flameLength: 0.6 }),
    [],
  )

  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const c = new THREE.Color()
    const up = new THREE.Vector3(0, 1, 0)
    points.forEach((p, i) => {
      q.setFromAxisAngle(up, p.r)
      m.compose(new THREE.Vector3(p.x, p.y - 0.15, p.z), q, new THREE.Vector3(p.s, p.s, p.s))
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, c.setHSL(0, 0, 0.85 + ((i * 7919) % 100) / 100 * 0.3))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [points])

  return <instancedMesh ref={ref} args={[geometry, material, points.length]} castShadow receiveShadow frustumCulled={false} />
}

export function Vegetation() {
  return (
    <group>
      {SPECIES.map((s, i) => (
        <SpeciesMesh key={s.key} species={s} seed={1234 + i * 999} />
      ))}
    </group>
  )
}
