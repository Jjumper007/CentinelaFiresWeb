import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { quality } from '../lib/quality'
import { FF_POS } from '../lib/shot'
import { AIR_LAYER } from './BlindAir'
import { fireUniforms } from './fireMaterial'
import { gust, gustUniforms } from './gust'
import { blindVolume } from './volume/state'

const COUNT = quality.tier === 'high' ? 1400 : 500
/** Metros que recorre cada pavesa a favor del viento antes de volver a nacer en el fuego. */
const RUN = 16

/** Semillas fijas: las pavesas salen iguales en cada carga. */
function seeds(count: number) {
  let state = 77123
  const rand = () => (state = (state * 16807) % 2147483647) / 2147483647
  const out = new Float32Array(count * 4)
  for (let i = 0; i < out.length; i++) out[i] = rand()
  return out
}

/**
 * Las pavesas de la racha del Acto I: el viento las arranca de la cortina de
 * fuego y las lleva, a ras de la hierba y a la altura del cuerpo, hasta pasar al
 * bombero y a la cámara. Son trazos alineados con el viento, más largos cuanto
 * más sopla. Todo ocurre en la GPU.
 *
 * Con el fuego volumétrico se dibujan después de él (en su `overlay`): dentro de
 * la escena las taparían las llamas justo cuando más se tienen que ver.
 */
export function GustSparks() {
  const { mesh, uniforms } = useMemo(() => {
    const quad = new THREE.PlaneGeometry(1, 1)
    const g = new THREE.InstancedBufferGeometry()
    g.index = quad.index
    g.setAttribute('position', quad.attributes.position)
    g.setAttribute('uv', quad.attributes.uv)
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds(COUNT), 4))
    g.instanceCount = COUNT

    const uniforms = {
      ...gustUniforms,
      uTime: fireUniforms.uTime,
      uSpeed: { value: 0 },
      uAhead: { value: 0 },
      uOrigin: { value: FF_POS.clone() },
      // Solo cuando van por delante del volumen: profundidad de la escena, para taparse a mano.
      uSceneDepth: { value: null as THREE.Texture | null },
      uSceneSize: { value: new THREE.Vector2(1, 1) },
      uManualDepth: { value: 0 },
    }
    const material = new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        uniform vec3 uGust; // dirección (x, z) y fuerza
        uniform float uGustTravel;
        uniform float uSpeed;
        uniform float uAhead;
        uniform vec3 uOrigin;
        uniform float uTime;
        attribute vec4 aSeed;
        varying vec2 vUv;
        varying float vAlpha;
        void main() {
          vec2 dir = uGust.xy;
          vec2 side = vec2(-dir.y, dir.x);
          // Cada pavesa recorre el pasillo del viento una y otra vez, a su ritmo.
          float rate = 0.75 + 0.7 * aSeed.x;
          float along = mod(aSeed.y * ${RUN.toFixed(1)} + uGustTravel * rate, ${RUN.toFixed(1)});
          float life = along / ${RUN.toFixed(1)};
          // Nace dentro del fuego, unos metros por detrás del borde de la cortina
          // (que está uAhead metros por delante del bombero): así, cuando ya le
          // envuelve, siguen llegándole pavesas de frente.
          float a = along - uAhead - 5.0;
          float swirl = along * (0.9 + aSeed.z) + aSeed.w * 30.0;
          float lateral = (aSeed.z - 0.5) * 11.0 + sin(along * (0.7 + aSeed.w) + aSeed.x * 40.0) * 0.45;
          // Sale baja y el aire caliente la va levantando, a remolinos.
          float y = 0.25 + aSeed.w * 2.4 + life * (0.6 + 2.0 * aSeed.x) + sin(swirl) * 0.25;
          vec3 centre = uOrigin + vec3(dir.x * a + side.x * lateral, y, dir.y * a + side.y * lateral);

          // Un trazo en la dirección en que se mueve, de canto a la cámara.
          vec3 axis = normalize(vec3(dir.x, 0.12 + cos(swirl) * 0.2, dir.y));
          vec3 toCam = cameraPosition - centre;
          float camDist = length(toCam);
          vec3 across = normalize(cross(axis, toCam));
          float len = 0.05 + uSpeed * 0.045 * rate;
          float width = 0.012 + 0.014 * aSeed.w;
          vec3 p = centre + axis * position.x * len + across * position.y * width;

          // Nace encendida y se apaga por el camino; parpadea.
          float glow = smoothstep(0.0, 0.03, life) * (1.0 - smoothstep(0.3, 1.0, life));
          float flick = 0.55 + 0.45 * sin(uTime * (17.0 + aSeed.x * 20.0) + aSeed.z * 50.0);
          // Con poca racha vuelan pocas; pegadas al objetivo serían manchas.
          float flying = step(fract(aSeed.y * 7.3 + aSeed.w), uGust.z * uGust.z * 1.1);
          vAlpha = glow * flick * flying * smoothstep(0.0, 0.25, uGust.z) * smoothstep(0.45, 1.7, camDist);
          gl_Position = vAlpha > 0.003 ? projectionMatrix * viewMatrix * vec4(p, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
          vUv = uv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uSceneDepth;
        uniform vec2 uSceneSize;
        uniform float uManualDepth;
        varying vec2 vUv;
        varying float vAlpha;
        void main() {
          // Detrás del bombero o de la hierba no se ve.
          if (uManualDepth > 0.5 && gl_FragCoord.z > texture2D(uSceneDepth, gl_FragCoord.xy / uSceneSize).r) discard;
          // Cabeza brillante y cola que se pierde.
          float tail = smoothstep(0.0, 0.85, vUv.x);
          float body = (1.0 - smoothstep(0.0, 1.0, abs(vUv.y - 0.5) * 2.0)) * tail * tail * (1.0 - smoothstep(0.92, 1.0, vUv.x));
          float a = body * vAlpha;
          if (a < 0.004) discard;
          // La mezcla aditiva ya multiplica por la opacidad.
          gl_FragColor = vec4(vec3(9.0, 2.0, 0.2), a);
        }
      `,
    })
    const mesh = new THREE.Mesh(g, material)
    mesh.frustumCulled = false
    mesh.renderOrder = 5
    mesh.layers.set(AIR_LAYER) // el mapa de la tableta no las ve
    mesh.visible = false
    return { mesh, uniforms }
  }, [])

  useEffect(() => () => void mesh.removeFromParent(), [mesh])

  useFrame((state) => {
    mesh.visible = gust.amount > 0.001
    uniforms.uSpeed.value = gust.speed
    uniforms.uAhead.value = gust.ahead
    // Por delante del fuego volumétrico si lo hay; si no, en la escena, como cualquier otra cosa.
    const pass = blindVolume.on ? blindVolume.pass : null
    const parent = pass ? pass.overlay : state.scene
    if (mesh.parent !== parent) parent.add(mesh)
    mesh.material.depthTest = pass === null
    uniforms.uManualDepth.value = pass ? 1 : 0
    if (pass) {
      uniforms.uSceneDepth.value = pass.sceneDepth.value
      uniforms.uSceneSize.value.copy(pass.sceneSize.value)
    }
  })

  return null
}
