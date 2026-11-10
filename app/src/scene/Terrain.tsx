import { useMemo } from 'react'
import * as THREE from 'three'
import { TERRAIN_MESH_SIZE, TERRAIN_SEGMENTS, TERRAIN_SIZE, heightAt, terrainColor } from '../lib/terrain'
import { arrivalHours } from '../lib/fireFront'
import { FF_POS, setDistance, setDrape } from '../lib/shot'
import { makeFireMaterial } from './fireMaterial'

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
      // Bajo el escenario de Blender el terreno se hunde para no atravesarlo;
      // el borde del set (0,5 m bajo la ladera) hace de junta.
      const under = 1 - THREE.MathUtils.smoothstep(setDistance(x, z), 12.5, 14.8)
      pos.setY(i, THREE.MathUtils.lerp(y, Math.min(y, FF_POS.y + setDrape(x, z) - 0.9), under))

      // Mosaico agrícola + monte según ruido y altura.
      terrainColor(x, z, y, c)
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
