import { useTexture } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo } from 'react'
import * as THREE from 'three'
import { arrivalHours } from '../lib/fireFront'
import { forest } from '../lib/forest'
import { quality, textures } from '../lib/quality'
import { TERRAIN_SIZE, heightAt } from '../lib/terrain'
import { BURST_FRAMES, apertura, opening } from '../lib/timeline'
import { ramp } from '../store'
import { air } from './air'
import { AIR_LAYER } from './BlindAir'
import { blindVolume } from './volume/state'
import { fireUniforms } from './fireMaterial'

/** Hacia dónde empuja el viento el humo (el mismo ángulo que lib/fireFront.ts). */
const WIND = new THREE.Vector2(Math.cos(-0.55), Math.sin(-0.55))

/** Lee un fotograma de una secuencia de 8×8 (el 0 está arriba a la izquierda). */
const FLIPBOOK = /* glsl */ `
  vec2 flipUv(float frame, vec2 uv) {
    float f = mod(floor(frame), 64.0);
    return vec2((mod(f, 8.0) + uv.x) / 8.0, 1.0 - (floor(f / 8.0) + 1.0 - uv.y) / 8.0);
  }
  vec4 flip(sampler2D tex, float frame, vec2 uv) {
    return mix(texture2D(tex, flipUv(frame, uv)), texture2D(tex, flipUv(frame + 1.0, uv)), fract(frame));
  }
`

const flameFragment = /* glsl */ `
  uniform sampler2D uFire;
  uniform float uGain;
  varying vec2 vUv;
  varying float vFrame;
  varying float vAmount;
  ${FLIPBOOK}
  void main() {
    // La llama ocupa el centro y la mitad baja de cada fotograma.
    vec2 uv = vec2(0.5 + (vUv.x - 0.5) * 0.5, 0.02 + vUv.y * 0.5);
    vec3 fire = flip(uFire, vFrame, uv).rgb;
    float body = max(fire.r, max(fire.g, fire.b));
    if (body < 0.004) discard;
    // Emite luz (se suma) y a la vez tapa un poco lo que hay detrás.
    gl_FragColor = vec4(fire * uGain * vAmount, body * 0.55 * vAmount);
  }
`

/** `gain`: cuánta luz emite. Las llamas lejanas necesitan más para leerse; de cerca, menos, o se queman a blanco. */
function flameMaterial(fire: THREE.Texture, vertexShader: string, uniforms: Record<string, THREE.IUniform>, gain: number) {
  return new THREE.ShaderMaterial({
    uniforms: { ...fireUniforms, uFire: { value: fire }, uGain: { value: gain }, ...uniforms },
    vertexShader,
    fragmentShader: flameFragment,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  })
}

/** Llamas a lo largo del frente: una por planta y otras sueltas en el pasto. Solo se ve la que está ardiendo. */
function Flames({ fire }: { fire: THREE.Texture }) {
  const mesh = useMemo(() => {
    const all = forest()
    const items: number[][] = [] // x, y, z, llegada, semilla, alto, ancho
    const add = (x: number, y: number, z: number, seed: number, h: number, w: number) =>
      items.push([x, y, z, arrivalHours(x, z), seed, h, w])
    for (const p of all.encina) add(p.x, p.y + 1.2 * p.scale, p.z, p.seed, 7.5 * p.scale, 5.2 * p.scale)
    for (const p of all.pino) add(p.x, p.y + 3.5 * p.scale, p.z, p.seed, 8.5 * p.scale, 4.2 * p.scale)
    for (const p of [...all.jara, ...all.retama]) if (p.seed < quality.grass) add(p.x, p.y, p.z, p.seed, 2.6 * p.scale, 2.0 * p.scale)
    // Fuego de pasto entre las plantas.
    let state = 4711
    const rand = () => (state = (state * 16807) % 2147483647) / 2147483647
    const half = TERRAIN_SIZE / 2 - 4
    for (let i = 0; i < 1500 * quality.grass; i++) {
      const x = (rand() * 2 - 1) * half
      const z = (rand() * 2 - 1) * half
      add(x, heightAt(x, z), z, rand(), 1.0 + rand() * 1.4, 1.6 + rand() * 1.6)
    }

    const g = new THREE.InstancedBufferGeometry()
    const quad = new THREE.PlaneGeometry(1, 1)
    g.index = quad.index
    g.setAttribute('position', quad.attributes.position)
    g.setAttribute('uv', quad.attributes.uv)
    g.setAttribute('aPos', new THREE.InstancedBufferAttribute(Float32Array.from(items.flatMap((i) => i.slice(0, 3))), 3))
    g.setAttribute('aData', new THREE.InstancedBufferAttribute(Float32Array.from(items.flatMap((i) => i.slice(3))), 4))
    g.instanceCount = items.length

    const material = flameMaterial(
      fire,
      /* glsl */ `
      attribute vec3 aPos;
      attribute vec4 aData; // llegada, semilla, alto, ancho
      uniform float uFront;
      uniform float uBurn;
      uniform float uTime;
      uniform float uReveal;
      varying vec2 vUv;
      varying float vFrame;
      varying float vAmount;
      void main() {
        float since = uFront - aData.x;
        float lasts = uBurn * 0.42;
        // A ciegas no se ven: el humo las tapa hasta que la tableta revela el mundo.
        float amount = smoothstep(0.0, 0.03, since) * (1.0 - smoothstep(lasts * 0.45, lasts, since)) * uReveal;
        float h = aData.z * amount * (0.85 + 0.15 * sin(uTime * 7.0 + aData.y * 40.0));
        float w = aData.w * mix(0.55, 1.0, amount);
        // Cartel que gira sobre su eje vertical para mirar a la cámara.
        vec2 toCam = normalize(cameraPosition.xz - aPos.xz);
        vec3 p = aPos + vec3(toCam.y, 0.0, -toCam.x) * position.x * w + vec3(0.0, (position.y + 0.5) * h, 0.0);
        gl_Position = amount > 0.002 ? projectionMatrix * viewMatrix * vec4(p, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
        vUv = uv;
        vFrame = uTime * 17.0 * (0.85 + 0.3 * aData.y) + aData.y * 64.0;
        vAmount = amount;
      }`,
      {},
      2.8,
    )
    const m = new THREE.Mesh(g, material)
    m.frustumCulled = false
    m.renderOrder = 3
    m.layers.set(AIR_LAYER) // el mapa de la tableta dibuja el frente, no las llamas
    return m
  }, [fire])

  return <primitive object={mesh} />
}

/**
 * La llamarada del Acto I: el cambio de viento le echa el fuego encima. Solo en
 * el nivel bajo: en ordenador es fuego simulado (scene/volume).
 */
function FlameBurst({ fire }: { fire: THREE.Texture }) {
  const { mesh, uniforms } = useMemo(() => {
    const COUNT = 13
    const g = new THREE.InstancedBufferGeometry()
    const quad = new THREE.PlaneGeometry(1, 1)
    g.index = quad.index
    g.setAttribute('position', quad.attributes.position)
    g.setAttribute('uv', quad.attributes.uv)
    const off = new Float32Array(COUNT * 3)
    for (let i = 0; i < COUNT; i++) {
      const a = (i / COUNT) * Math.PI * 2 + Math.sin(i * 12.9898) * 0.5
      const r = Math.sqrt((i + 0.5) / COUNT)
      off.set([Math.cos(a) * r, Math.sin(a) * r, (Math.sin(i * 78.233) * 43758.5453) % 1], i * 3)
    }
    g.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 3))
    g.instanceCount = COUNT
    const uniforms = { uBurstPos: { value: new THREE.Vector3() }, uBurst: { value: 0 } }
    const material = flameMaterial(
      fire,
      /* glsl */ `
      attribute vec3 aOff; // posición en el corro (x, z) y semilla
      uniform vec3 uBurstPos;
      uniform float uBurst;
      uniform float uTime;
      varying vec2 vUv;
      varying float vFrame;
      varying float vAmount;
      void main() {
        float seed = abs(aOff.z);
        // Las del centro prenden antes; todas crecen con la llamarada.
        float amount = smoothstep(length(aOff.xy) * 0.55, length(aOff.xy) * 0.55 + 0.35, uBurst);
        float h = mix(1.2, 5.6, uBurst) * (0.55 + 0.45 * seed) * amount * (0.88 + 0.12 * sin(uTime * 9.0 + seed * 30.0));
        float w = h * 0.56;
        vec3 base = uBurstPos + vec3(aOff.x, 0.0, aOff.y) * mix(0.6, 3.6, uBurst);
        vec2 toCam = normalize(cameraPosition.xz - base.xz);
        vec3 p = base + vec3(toCam.y, 0.0, -toCam.x) * position.x * w + vec3(0.0, (position.y + 0.5) * h, 0.0);
        gl_Position = amount > 0.002 ? projectionMatrix * viewMatrix * vec4(p, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
        vUv = uv;
        vFrame = uTime * 19.0 * (0.85 + 0.3 * seed) + seed * 64.0;
        vAmount = amount;
      }`,
      uniforms,
      1.25,
    )
    const mesh = new THREE.Mesh(g, material)
    mesh.frustumCulled = false
    mesh.renderOrder = 4
    mesh.layers.set(AIR_LAYER)
    return { mesh, uniforms }
  }, [fire])

  useFrame(() => {
    const on = !blindVolume.on && opening.clip === 'ciegas' && opening.frame >= BURST_FRAMES[0]
    mesh.visible = on
    if (!on || !apertura.flame) return
    // Los carteles crecen más despacio que el fuego volumétrico: llenan el plano
    // al llegar el fundido. Si lo llenaran antes, con la cámara dentro solo se
    // vería una pantalla amarilla.
    uniforms.uBurst.value = ramp(opening.frame, BURST_FRAMES[0], 232)
    apertura.flame.getWorldPosition(uniforms.uBurstPos.value)
    // El origen de la llama de Blender está a ras de suelo, a los pies del bombero.
    uniforms.uBurstPos.value.y = heightAt(uniforms.uBurstPos.value.x, uniforms.uBurstPos.value.z) - 0.15
  })

  return <primitive object={mesh} />
}

/** Columna de humo: bocanadas que nacen donde arde, suben y se van con el viento. */
function Smoke({ smoke }: { smoke: THREE.Texture }) {
  const mesh = useMemo(() => {
    const COUNT = Math.round(440 * (quality.tier === 'high' ? 1 : 0.45))
    let state = 90210
    const rand = () => (state = (state * 16807) % 2147483647) / 2147483647
    const half = TERRAIN_SIZE / 2 - 8
    const pos = new Float32Array(COUNT * 3)
    const data = new Float32Array(COUNT * 4)
    for (let i = 0; i < COUNT; i++) {
      const x = (rand() * 2 - 1) * half
      const z = (rand() * 2 - 1) * half
      pos.set([x, heightAt(x, z), z], i * 3)
      data.set([arrivalHours(x, z), rand(), 0.75 + rand() * 0.6, rand() * Math.PI * 2], i * 4)
    }
    const g = new THREE.InstancedBufferGeometry()
    const quad = new THREE.PlaneGeometry(1, 1)
    g.index = quad.index
    g.setAttribute('position', quad.attributes.position)
    g.setAttribute('uv', quad.attributes.uv)
    g.setAttribute('aPos', new THREE.InstancedBufferAttribute(pos, 3))
    g.setAttribute('aData', new THREE.InstancedBufferAttribute(data, 4))
    g.instanceCount = COUNT

    const material = new THREE.ShaderMaterial({
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
        ...air,
        ...fireUniforms,
        uSmoke: { value: smoke },
        uWindDir: { value: WIND },
      },
      fog: true,
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        attribute vec3 aPos;
        attribute vec4 aData; // llegada, semilla, tamaño, giro
        uniform float uFront;
        uniform float uBurn;
        uniform float uTime;
        uniform vec2 uWindDir;
        varying vec2 vUv;
        varying float vFrame;
        varying float vAlpha;
        varying float vAge;
        #include <fog_pars_vertex>
        void main() {
          float since = uFront - aData.x;
          // Humea mientras arde y un buen rato después.
          float smoking = smoothstep(0.0, 0.05, since) * (1.0 - smoothstep(uBurn * 0.9, uBurn * 2.4, since));
          float age = fract(uTime * (0.04 + 0.025 * aData.y) + aData.y * 9.7);
          vec3 centre = aPos;
          centre.y += 1.5 + age * (34.0 + 30.0 * aData.y);
          centre.xz += uWindDir * (age * 12.0 + age * age * 52.0);
          centre.x += sin(uTime * 0.21 + aData.y * 40.0) * 2.5 * age;
          float size = mix(5.0, 34.0, pow(age, 0.7)) * aData.z;
          float c = cos(aData.w + age * 0.9);
          float s = sin(aData.w + age * 0.9);
          vec4 mvPosition = viewMatrix * vec4(centre, 1.0);
          mvPosition.xy += mat2(c, -s, s, c) * position.xy * size;
          vAlpha = smoking * smoothstep(0.0, 0.07, age) * (1.0 - smoothstep(0.5, 1.0, age));
          gl_Position = vAlpha > 0.002 ? projectionMatrix * mvPosition : vec4(2.0, 2.0, 2.0, 1.0);
          vUv = uv;
          vFrame = age * 62.0;
          vAge = age;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uSmoke;
        uniform vec3 uSunColor;
        uniform vec3 uSkyColor;
        uniform float uFireGlow;
        varying vec2 vUv;
        varying float vFrame;
        varying float vAlpha;
        varying float vAge;
        #include <fog_pars_fragment>
        ${FLIPBOOK}
        void main() {
          vec4 puff = flip(uSmoke, vFrame, vUv);
          float alpha = puff.a * vAlpha * 0.8;
          if (alpha < 0.004) discard;
          // El humo de monte es pardo abajo y se aclara al subir. Lo iluminan el sol,
          // el cielo y, por debajo, el propio fuego.
          vec3 body = mix(vec3(0.36, 0.32, 0.29), vec3(0.8, 0.8, 0.8), smoothstep(0.0, 0.6, vAge));
          // La luz se lleva hacia el gris: el humo dispersa todo el espectro.
          vec3 sky = mix(uSkyColor, vec3(dot(uSkyColor, vec3(0.333))), 0.55);
          vec3 sunL = mix(uSunColor, vec3(dot(uSunColor, vec3(0.333))), 0.45);
          vec3 light = sky * 0.9 + sunL * 0.3 * puff.r;
          light += vec3(1.0, 0.36, 0.08) * uFireGlow * 0.9 * (1.0 - smoothstep(0.0, 0.3, vAge)) * (1.0 - vUv.y * 0.6);
          gl_FragColor = vec4(body * light * mix(0.45, 1.0, puff.r), alpha);
          #include <fog_fragment>
        }`,
    })
    const m = new THREE.Mesh(g, material)
    m.frustumCulled = false
    m.renderOrder = 2
    m.layers.set(AIR_LAYER)
    return m
  }, [smoke])

  return <primitive object={mesh} />
}

/** Todo lo que arde a la vista: llamas del frente, la llamarada del Acto I y el humo. */
export function Fire() {
  const level = quality.tier === 'high' ? 'hi' : 'lo'
  const [fire, smoke] = useTexture([textures.file(`fire_${level}.webp`), textures.file(`smoke_${level}.webp`)])

  useLayoutEffect(() => {
    fire.colorSpace = THREE.SRGBColorSpace
    smoke.colorSpace = THREE.NoColorSpace
    fire.needsUpdate = true
    smoke.needsUpdate = true
  }, [fire, smoke])

  return (
    <>
      <Smoke smoke={smoke} />
      <Flames fire={fire} />
      <FlameBurst fire={fire} />
    </>
  )
}
