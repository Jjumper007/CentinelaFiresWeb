import { useMemo } from 'react'
import * as THREE from 'three'
import { TERRAIN_MESH_SIZE, TERRAIN_SEGMENTS, TERRAIN_SIZE, fbm, heightAt } from '../lib/terrain'
import { arrivalHours } from '../lib/fireFront'
import { makeFireMaterial } from './fireMaterial'

// Paleta de verano ibérico: pasto agostado, olivo, monte bajo, roca.
const DRY_GRASS = new THREE.Color('#c9a25e')
const STUBBLE = new THREE.Color('#b08a4a')
const SCRUB = new THREE.Color('#6f6a3a')
const ROCK = new THREE.Color('#7b7266')

export function Terrain() {
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(TERRAIN_MESH_SIZE, TERRAIN_MESH_SIZE, TERRAIN_SEGMENTS, TERRAIN_SEGMENTS)
    g.rotateX(-Math.PI / 2)
    const pos = g.attributes.position as THREE.BufferAttribute
    const colors = new Float32Array(pos.count * 3)
    const arrival = new Float32Array(pos.count)
    const c = new THREE.Color()

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const z = pos.getZ(i)
      const y = heightAt(x, z)
      pos.setY(i, y)

      // Mosaico agrícola + monte según ruido y altura.
      const patch = fbm(x * 0.05, z * 0.05, 2, 9)
      c.copy(patch > 0.1 ? STUBBLE : DRY_GRASS)
      c.lerp(SCRUB, THREE.MathUtils.smoothstep(y, 6, 16))
      c.lerp(ROCK, THREE.MathUtils.smoothstep(y, 22, 34))
      c.offsetHSL(0, 0, (Math.random() - 0.5) * 0.04)
      c.toArray(colors, i * 3)

      // Fuera de la zona de vegetación el fuego se frena mucho: no arde el mundo entero.
      const outside = Math.max(0, Math.max(Math.abs(x), Math.abs(z)) - TERRAIN_SIZE / 2)
      arrival[i] = arrivalHours(x, z) + outside * 0.4
    }

    g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    g.setAttribute('aArrival', new THREE.BufferAttribute(arrival, 1))
    g.computeVertexNormals()
    return g
  }, [])

  const material = useMemo(
    () => makeFireMaterial({ vertexColors: true, roughness: 1 }, { charColor: '#1c1714', isochrones: true, flame: 1.1, flameLength: 0.25 }),
    [],
  )

  return <mesh geometry={geometry} material={material} receiveShadow />
}
