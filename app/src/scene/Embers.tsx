import { useMemo } from 'react'
import * as THREE from 'three'
import { TERRAIN_SIZE, heightAt } from '../lib/terrain'
import { arrivalHours } from '../lib/fireFront'
import { fireUniforms } from './fireMaterial'

const COUNT = 6000

/**
 * Pavesas: cada partícula nace en un punto del terreno y solo es visible
 * mientras ese punto arde. Sube, deriva con el viento y se apaga.
 * Todo ocurre en la GPU: la CPU no toca las posiciones.
 */
export function Embers() {
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const pos = new Float32Array(COUNT * 3)
    const arrival = new Float32Array(COUNT)
    const seed = new Float32Array(COUNT)
    const half = TERRAIN_SIZE / 2 - 10
    for (let i = 0; i < COUNT; i++) {
      const x = (Math.random() * 2 - 1) * half
      const z = (Math.random() * 2 - 1) * half
      pos.set([x, heightAt(x, z) + 0.5, z], i * 3)
      arrival[i] = arrivalHours(x, z)
      seed[i] = Math.random()
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aArrival', new THREE.BufferAttribute(arrival, 1))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    return g
  }, [])

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          ...fireUniforms,
          uWind: { value: new THREE.Vector2(Math.cos(-0.55), Math.sin(-0.55)) },
          uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: /* glsl */ `
          uniform float uFront;
          uniform float uTime;
          uniform float uBurn;
          uniform float uReveal;
          uniform vec2 uWind;
          uniform float uPixelRatio;
          attribute float aArrival;
          attribute float aSeed;
          varying float vAlpha;
          void main() {
            float since = uFront - aArrival;
            float alive = step(0.0, since) * (1.0 - smoothstep(uBurn * 0.6, uBurn * 1.6, since));
            float life = fract(uTime * (0.25 + aSeed * 0.35) + aSeed * 13.0);
            vec3 p = position;
            p.y += life * (10.0 + aSeed * 18.0);
            p.xz += uWind * life * (6.0 + aSeed * 10.0);
            p.x += sin(uTime * 2.0 + aSeed * 40.0) * 0.6 * life;
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = (1.5 + aSeed * 2.5) * uPixelRatio * (90.0 / -mv.z);
            vAlpha = alive * (1.0 - life) * smoothstep(0.0, 0.08, life) * uReveal;
          }
        `,
        fragmentShader: /* glsl */ `
          varying float vAlpha;
          void main() {
            float d = length(gl_PointCoord - 0.5);
            float a = smoothstep(0.5, 0.0, d) * vAlpha;
            if (a < 0.01) discard;
            gl_FragColor = vec4(vec3(1.0, 0.45, 0.1) * 3.0, a);
          }
        `,
      }),
    [],
  )

  return <points geometry={geometry} material={material} frustumCulled={false} />
}
