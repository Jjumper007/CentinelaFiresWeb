import { useGLTF } from '@react-three/drei'
import { useMemo } from 'react'
import * as THREE from 'three'
import { heightAt, terrainColor } from '../lib/terrain'
import { FF_POS, FF_YAW, SET_HALF, setDrape } from '../lib/shot'

const MODEL = `${import.meta.env.BASE_URL}models/apertura_set.glb`
/** Materiales que forman el suelo: en sus bordes se funden con el terreno de la web. */
const GROUND = new Set(['M_Pasto', 'M_Pasto_Seco', 'M_Tierra', 'M_Ceniza'])

/**
 * El escenario hecho a mano alrededor del bombero. Al cargarlo se adapta al
 * mundo generado: sigue la ladera real y su suelo acaba con el color del
 * terreno, para que al subir la cámara no se vea dónde termina.
 */
export function ApertureSet() {
  const { scene } = useGLTF(MODEL, false)

  useMemo(() => {
    // El GLB está en caché y React puede repetir este cálculo: se adapta una sola vez.
    if (scene.userData.adapted) return
    scene.userData.adapted = true

    const cos = Math.cos(FF_YAW)
    const sin = Math.sin(FF_YAW)
    const own = new THREE.Color()
    const world = new THREE.Color()

    scene.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      mesh.castShadow = true
      mesh.receiveShadow = true
      const source = mesh.material as THREE.MeshStandardMaterial
      const g = mesh.geometry
      const pos = g.attributes.position as THREE.BufferAttribute
      const isGround = GROUND.has(source.name)
      const colors = isGround ? new Float32Array(pos.count * 3) : null
      own.copy(source.color)

      for (let i = 0; i < pos.count; i++) {
        const lx = pos.getX(i)
        const y = pos.getY(i)
        const lz = pos.getZ(i)
        const x = FF_POS.x + lx * cos + lz * sin
        const z = FF_POS.z - lx * sin + lz * cos
        pos.setY(i, y + setDrape(x, z))

        if (colors) {
          // Las piezas altas de un material de suelo (troncos carbonizados) no se funden.
          const edge = y < 0.5 ? THREE.MathUtils.smoothstep(Math.max(Math.abs(lx), Math.abs(lz)), SET_HALF - 4, SET_HALF - 0.8) : 0
          terrainColor(x, z, heightAt(x, z), world)
          world.lerpColors(own, world, edge).toArray(colors, i * 3)
        }
      }

      pos.needsUpdate = true
      g.computeBoundingBox()
      g.computeBoundingSphere()
      if (colors) {
        g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
        source.vertexColors = true
        source.color.set('#ffffff')
      }
      source.flatShading = true
      source.roughness = 1
      source.metalness = 0
      source.needsUpdate = true
    })
  }, [scene])

  return <primitive object={scene} position={FF_POS} rotation={[0, FF_YAW, 0]} />
}

useGLTF.preload(MODEL, false)
