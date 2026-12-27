import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { FF_POS } from '../lib/shot'
import { opening } from '../lib/timeline'
import { gust } from './gust'
import { blindVolume } from './volume/state'

/** Capa solo de la cámara principal: el mapa de la tableta no ve el humo. */
export const AIR_LAYER = 1

const ASH_COUNT = 1200
const SMOKE_COUNT = 46
const ASH_BOX = 22

/**
 * El aire del Acto I: ceniza en suspensión y humo a pocos metros. Desaparece
 * cuando la tableta enciende el mundo. En ordenador el humo es un volumen
 * (scene/volume) y aquí solo queda la ceniza.
 */
export function BlindAir() {
  const ashRef = useRef<THREE.Points>(null)
  const smokeRef = useRef<THREE.Mesh>(null)
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uAmount: { value: 1 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      // Lo que la racha de la llamarada ha arrastrado la ceniza (m, en x y z).
      uDrift: { value: new THREE.Vector2() },
    }),
    [],
  )

  const ash = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const pos = new Float32Array(ASH_COUNT * 3)
    const seed = new Float32Array(ASH_COUNT)
    for (let i = 0; i < ASH_COUNT; i++) {
      pos.set([Math.random() * ASH_BOX, Math.random() * 9, Math.random() * ASH_BOX], i * 3)
      seed[i] = Math.random()
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    return g
  }, [])

  const ashMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        vertexShader: /* glsl */ `
          uniform float uTime;
          uniform float uPixelRatio;
          uniform vec2 uDrift;
          attribute float aSeed;
          varying float vSeed;
          void main() {
            vec3 p = position;
            p.y = mod(p.y - uTime * (0.12 + aSeed * 0.2), 9.0) - 1.5;
            p.x = mod(p.x + uTime * 0.25 + sin(uTime * 0.6 + aSeed * 30.0) * 0.5 + uDrift.x * (0.7 + 0.6 * aSeed), ${ASH_BOX.toFixed(1)}) - ${(ASH_BOX / 2).toFixed(1)};
            p.z = mod(p.z + uTime * 0.12 + uDrift.y * (0.7 + 0.6 * aSeed), ${ASH_BOX.toFixed(1)}) - ${(ASH_BOX / 2).toFixed(1)};
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = min(14.0, (0.7 + aSeed * 1.3) * uPixelRatio * (9.0 / max(0.4, -mv.z)));
            vSeed = aSeed;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uAmount;
          varying float vSeed;
          void main() {
            float d = length(gl_PointCoord - 0.5);
            float a = (1.0 - smoothstep(0.15, 0.5, d)) * (0.25 + vSeed * 0.55) * uAmount;
            if (a < 0.01) discard;
            gl_FragColor = vec4(vec3(0.72), a);
          }
        `,
      }),
    [uniforms],
  )

  const smoke = useMemo(() => {
    const quad = new THREE.PlaneGeometry(1, 1)
    const g = new THREE.InstancedBufferGeometry()
    g.index = quad.index
    g.setAttribute('position', quad.attributes.position)
    g.setAttribute('uv', quad.attributes.uv)
    const centre = new Float32Array(SMOKE_COUNT * 3)
    const data = new Float32Array(SMOKE_COUNT * 2)
    for (let i = 0; i < SMOKE_COUNT; i++) {
      const a = Math.random() * Math.PI * 2
      const r = 3 + Math.random() * 13
      centre.set([Math.cos(a) * r, 0.4 + Math.random() * 4.5, Math.sin(a) * r], i * 3)
      data.set([5 + Math.random() * 7, Math.random()], i * 2)
    }
    g.setAttribute('aCentre', new THREE.InstancedBufferAttribute(centre, 3))
    g.setAttribute('aData', new THREE.InstancedBufferAttribute(data, 2))
    g.instanceCount = SMOKE_COUNT
    return g
  }, [])

  const smokeMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        vertexShader: /* glsl */ `
          uniform float uTime;
          attribute vec3 aCentre;
          attribute vec2 aData;
          varying vec2 vUv;
          varying float vSeed;
          void main() {
            vec3 c = aCentre;
            c.x += sin(uTime * 0.07 + aData.y * 20.0) * 1.6;
            c.y += sin(uTime * 0.05 + aData.y * 11.0) * 0.5;
            vec4 mv = modelViewMatrix * vec4(c, 1.0);
            mv.xy += position.xy * aData.x;
            gl_Position = projectionMatrix * mv;
            vUv = uv;
            vSeed = aData.y;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uAmount;
          varying vec2 vUv;
          varying float vSeed;
          float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float noise(vec2 p) {
            vec2 i = floor(p), f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
          }
          void main() {
            float d = length(vUv - 0.5);
            vec2 q = vUv * 3.5 + vSeed * 9.0 + vec2(uTime * 0.04, -uTime * 0.03);
            float n = noise(q) * 0.65 + noise(q * 2.1) * 0.35;
            float a = (1.0 - smoothstep(0.08, 0.5, d)) * smoothstep(0.25, 0.75, n) * 0.34 * uAmount;
            if (a < 0.005) discard;
            gl_FragColor = vec4(vec3(0.085), a);
          }
        `,
      }),
    [uniforms],
  )

  useLayoutEffect(() => {
    ashRef.current?.layers.set(AIR_LAYER)
    smokeRef.current?.layers.set(AIR_LAYER)
  }, [])

  useFrame((state, delta) => {
    uniforms.uTime.value = state.clock.elapsedTime
    // Con la llamarada, la ceniza deja de caer mansa y cruza el plano con el viento.
    uniforms.uDrift.value.addScaledVector(gust.dir, gust.speed * gust.amount * 0.85 * Math.min(delta, 1 / 30))
    // El humo se abre antes de que la onda de color llegue al horizonte.
    const amount = Math.pow(opening.blind, 1.5)
    uniforms.uAmount.value = amount
    if (ashRef.current) ashRef.current.visible = amount > 0.001
    if (smokeRef.current) smokeRef.current.visible = amount > 0.001 && !blindVolume.on
  })

  return (
    <group position={[FF_POS.x, FF_POS.y, FF_POS.z]}>
      <points ref={ashRef} geometry={ash} material={ashMaterial} frustumCulled={false} />
      <mesh ref={smokeRef} geometry={smoke} material={smokeMaterial} frustumCulled={false} />
    </group>
  )
}
