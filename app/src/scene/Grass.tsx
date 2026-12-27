import { useTexture } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import { WIND } from '../lib/fireFront'
import { groundField } from '../lib/ground'
import { GRASS_REACH, quality, textures } from '../lib/quality'
import { FF_POS } from '../lib/shot'
import { heightAt } from '../lib/terrain'
import { air } from './air'
import { AIR_LAYER } from './BlindAir'
import { fireUniforms } from './fireMaterial'
import { GROUND_COVER, MOUND } from './groundCover'
import { gustUniforms } from './gust'

/** Altura media de una brizna (m) y ancho en la base (m) en el anillo cercano. */
const BLADE_HEIGHT = 0.4
const BLADE_WIDTH = 0.017
/** Separación entre briznas (m) para la que vale BLADE_WIDTH: si hay menos briznas, son más anchas. */
const REFERENCE_CELL = 0.09
/** Cuánto se adelanta la cuadrícula hacia donde mira la cámara (en semilados). */
const LOOK_AHEAD = 0.7
/** Dónde empieza a ralear un anillo, como fracción de su alcance. */
const FADE_START = 0.74

/**
 * Una brizna: una tira que se estrecha hasta la punta. Los vértices no llevan
 * posición sino (lado, tramo): el shader les da forma.
 */
function bladeGeometry(segments: number, count: number) {
  const position: number[] = []
  const index: number[] = []
  for (let i = 0; i < segments; i++) position.push(-1, i / segments, 0, 1, i / segments, 0)
  position.push(0, 1, 0)
  for (let i = 0; i < segments - 1; i++) {
    const l = i * 2
    index.push(l, l + 1, l + 2, l + 1, l + 3, l + 2)
  }
  const tip = segments * 2
  index.push(tip - 2, tip - 1, tip)

  const g = new THREE.InstancedBufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  // Sin atributo de normales three sombrea por caras; la normal real la calcula el shader.
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(position.length), 3))
  g.setIndex(index)
  g.instanceCount = count
  return g
}

const VERTEX_PARS = /* glsl */ `
  uniform sampler2D uGround;
  uniform vec3 uGroundDim; // mitad del lado (m), celda (m), celdas por lado
  uniform sampler2D uSoil;
  uniform sampler2D uBaked;
  uniform vec2 uCenter;
  uniform vec4 uRing; // separación (m), briznas por lado, ancho ×, alto ×
  uniform vec4 uFade; // aparece entre x e y, desaparece entre z y w (m a la cámara)
  uniform vec2 uWindDir;
  uniform vec2 uFF;
  uniform vec3 uTip1;
  uniform vec3 uTip2;
  uniform vec3 uTip3;
  uniform vec3 uRoot;
  uniform float uFront;
  uniform float uTime;
  uniform float uWind;
  uniform vec3 uGust; // la racha del Acto I: dirección (x, z) y fuerza
  uniform float uGustTravel;
  uniform float uFireGlow;
  uniform float uForecast;
  varying vec3 vGrass;
  varying vec3 vGlow;
  varying vec3 vBaked; // oclusión, sol horneado, tramo de la brizna
  ${GROUND_COVER}

  // Altura y hora de llegada del fuego sobre los mismos triángulos de la malla.
  vec2 groundAt(vec2 xz, out vec3 nrm) {
    vec2 g = (xz + uGroundDim.x) / uGroundDim.y;
    vec2 gi = clamp(floor(g), vec2(0.0), vec2(uGroundDim.z - 1.0));
    vec2 f = clamp(g - gi, 0.0, 1.0);
    ivec2 i = ivec2(gi);
    vec2 a = texelFetch(uGround, i, 0).rg;
    vec2 b = texelFetch(uGround, i + ivec2(0, 1), 0).rg;
    vec2 c = texelFetch(uGround, i + ivec2(1, 1), 0).rg;
    vec2 d = texelFetch(uGround, i + ivec2(1, 0), 0).rg;
    vec2 v;
    vec2 slope;
    if (f.x + f.y < 1.0) {
      v = a + f.x * (d - a) + f.y * (b - a);
      slope = vec2(d.x - a.x, b.x - a.x);
    } else {
      v = c + (1.0 - f.x) * (b - c) + (1.0 - f.y) * (d - c);
      slope = vec2(c.x - b.x, c.x - d.x);
    }
    nrm = normalize(vec3(-slope.x, uGroundDim.y, -slope.y));
    return v;
  }
`

const VERTEX_MAIN = /* glsl */ `
  float bladeT = position.y;
  float bladeSide = position.x;

  // La brizna n.º gl_InstanceID ocupa una casilla de una cuadrícula que sigue a
  // la cámara a saltos de una casilla: cada casilla del mundo da siempre la
  // misma brizna, así que al moverse no bailan.
  int gridSide = int(uRing.y);
  vec2 gridCell = vec2(float(gl_InstanceID % gridSide), float(gl_InstanceID / gridSide));
  vec2 cell = floor(uCenter / uRing.x) + gridCell - floor(uRing.y * 0.5);
  vec4 h = hash42(cell + uRing.x * 100.0);
  vec4 h2 = hash42(cell + uRing.x * 100.0 + 37.3);
  vec2 root = (cell + 0.5 + (h.xy - 0.5) * 0.92) * uRing.x;

  // Matas: cada brizna pertenece a la mata más cercana y hereda su carácter
  // (altura, tono, hacia dónde cae). Unas matas son prietas y otras abiertas.
  const float CLUMP = 0.85;
  vec2 clumpBase = floor(root / CLUMP - 0.5);
  float clumpDist = 1e9;
  vec2 clumpPos = root;
  vec4 clump = vec4(0.5);
  for (int k = 0; k < 4; k++) {
    vec2 cc = clumpBase + vec2(float(k & 1), float(k >> 1));
    vec4 ch = hash42(cc + 91.7);
    vec2 cp = (cc + 0.5 + (ch.xy - 0.5) * 0.7) * CLUMP;
    float dd = distance(cp, root);
    if (dd < clumpDist) {
      clumpDist = dd;
      clumpPos = cp;
      clump = ch;
    }
  }
  root = mix(root, clumpPos, 0.32 * clump.z);

  vec3 groundNormal;
  vec2 ground = groundAt(root, groundNormal);
  vec3 rootPos = vec3(root.x, ground.x, root.y);
  vec3 toCam = cameraPosition - rootPos;
  float dist = length(toCam);
  float cover = grassCover(root, uFF);

  // Cada anillo releva al anterior: las briznas nacen y mueren de una en una.
  float keep = smoothstep(uFade.x, uFade.y, dist) * (1.0 - smoothstep(uFade.z, uFade.w, dist));
  float grow = clamp((keep * 1.2 - h.w) * 5.0, 0.0, 1.0);
  // Lo que pisa el bombero: la hierba está más baja y algo más rala.
  float trodden = smoothstep(0.3, 1.3, distance(root, uFF));
  grow *= step(h2.x, smoothstep(0.0, 0.7, cover) * 1.05 * mix(0.45, 1.0, trodden)) * mix(0.5, 1.0, trodden);

  vec3 bladePos = vec3(0.0, -1.0e4, 0.0);
  vec3 objectNormal = vec3(0.0, 1.0, 0.0);
  vGrass = vec3(0.0);
  vGlow = vec3(0.0);
  vBaked = vec3(0.0);
  // Las briznas que no existen (calveros, fuera de su anillo) se quedan en un
  // punto y no pagan el resto de la cuenta.
  if (grow > 0.0) {

  // El fuego: la brizna prende por la punta, se consume y queda un rastrojo negro.
  float since = uFront - ground.y + (h2.y - 0.5) * 0.035;
  float charred = smoothstep(0.0, 0.045, since);
  float consumed = smoothstep(0.008, 0.09, since);
  float burning = smoothstep(0.0, 0.012, since) * (1.0 - smoothstep(0.03, 0.09, since));

  float bladeH = ${BLADE_HEIGHT.toFixed(3)} * uRing.w * mix(0.55, 1.35, clump.x) * mix(0.7, 1.2, h2.z) * mix(0.65, 1.0, cover);
  bladeH *= grow * mix(1.0, mix(0.07, 0.28, h2.w), consumed);

  // Viento: rachas que cruzan el campo en la dirección del fuego y un temblor propio.
  float windK = uWind * 9.0;
  float gust = vnoise(root * 0.085 - uWindDir * uTime * 0.6);
  gust = gust * gust * (0.6 + 0.8 * vnoise(root * 0.31 - uWindDir * uTime * 1.3));
  float flutter = sin(uTime * (3.2 + h2.w * 2.6) + h.y * 6.2832 + dot(root, vec2(0.71, 0.43)));
  float wind = windK * (0.25 + 1.3 * gust) * (1.0 - consumed);
  // La racha de la llamarada tumba la hierba hacia donde sopla, a oleadas que
  // corren con el aire, y la deja temblando.
  float blast = uGust.z * (0.5 + 0.5 * vnoise(root * 0.4 - uGust.xy * uGustTravel * 0.4)) * (1.0 - consumed);

  float facing = clump.w * 6.2832 + (h.x - 0.5) * 2.6;
  vec2 face = normalize(vec2(cos(facing), sin(facing)) + uWindDir * wind * 1.4 + uGust.xy * blast * 5.0);
  float lean = min(1.35, 0.18 + 0.6 * h2.w * h2.w + wind * 0.55 + blast * 0.95 + flutter * 0.05 * (windK + blast * 2.5));

  // Curva de Bézier en el plano hacia el que cae la brizna.
  vec2 p1 = vec2(0.0, bladeH * 0.55);
  vec2 p2 = bladeH * vec2(sin(lean), cos(lean));
  vec2 curve = 2.0 * (1.0 - bladeT) * bladeT * p1 + bladeT * bladeT * p2;
  vec2 dCurve = 2.0 * (1.0 - 2.0 * bladeT) * p1 + 2.0 * bladeT * p2 + vec2(0.0, 1e-4);

  vec3 face3 = vec3(face.x, 0.0, face.y);
  vec3 side3 = vec3(-face.y, 0.0, face.x);
  // Una brizna vista de canto desaparece: se gira un poco hacia la cámara.
  vec2 across = normalize(vec2(-toCam.z, toCam.x) + 1e-5);
  float edgeOn = dot(side3.xz, across);
  side3.xz = normalize(side3.xz + across * (edgeOn < 0.0 ? -1.0 : 1.0) * (1.0 - abs(edgeOn)) * 0.75);

  float width = ${BLADE_WIDTH.toFixed(3)} * uRing.z * mix(0.7, 1.3, h2.y) * (1.0 - 0.82 * smoothstep(0.15, 1.0, bladeT)) * step(0.001, grow);
  bladePos = rootPos + face3 * curve.x + vec3(0.0, curve.y - 0.03, 0.0) + side3 * (bladeSide * width);

  // Normal: la de la tira, de cara a la cámara, con el lomo redondeado y
  // mezclada con la del suelo para que el campo no centellee.
  vec3 tangent = normalize(face3 * dCurve.x + vec3(0.0, dCurve.y, 0.0));
  objectNormal = normalize(cross(side3, tangent));
  if (dot(objectNormal, toCam) < 0.0) objectNormal = -objectNormal;
  objectNormal = normalize(objectNormal + side3 * bladeSide * 0.3);
  objectNormal = normalize(mix(objectNormal, groundNormal, mix(0.45, 0.8, smoothstep(8.0, 40.0, dist))));

  // Color: paja, más oscura en la base, con el tono del suelo que tiene debajo.
  vec2 soilUv = vec2(root.x, -root.y) / (2.0 * uGroundDim.x) + 0.5;
  vec3 soil = textureLod(uSoil, soilUv, 0.0).rgb;
  vec3 baked = textureLod(uBaked, soilUv, 0.0).rgb;
  vec3 tip = mix(uTip1, uTip2, clump.y);
  tip = mix(tip, uTip3, smoothstep(0.7, 1.0, h.z) * 0.8) * mix(0.82, 1.12, h2.z);
  vec3 grass = mix(uRoot, tip, smoothstep(0.0, 0.75, bladeT));
  grass = mix(grass, soil * 1.3, 0.22);
  grass = mix(grass, vec3(0.022, 0.019, 0.017), charred * 0.95);
  vGrass = grass;
  vBaked = vec3(baked.r * mix(0.62, 1.0, bladeT), baked.g, bladeT);

  float flick = 0.7 + 0.3 * sin(uTime * 14.0 + h.x * 40.0) * sin(uTime * 8.3 + root.x * 0.9);
  vGlow = vec3(1.0, 0.33, 0.05) * burning * flick * 2.6 * mix(0.25, 1.0, bladeT);
  // La luz de las llamas, como en el suelo.
  vGlow += grass * vec3(1.0, 0.42, 0.12) * exp(-abs(since) * 1.8) * uFireGlow * flick;
  // La previsión del modelo, en cian, también se lee sobre la hierba.
  float hourLine = 1.0 - smoothstep(0.0, 0.02, abs(fract(ground.y + 0.5) - 0.5));
  float ahead = step(uFront, ground.y) * (1.0 - smoothstep(uFront + uForecast * 0.6, uFront + uForecast, ground.y));
  vGlow += vec3(0.3, 0.85, 1.0) * (hourLine * 0.75 + 0.035) * ahead * step(0.01, uForecast);

  }
`

type RingConfig = (typeof quality.grassRings)[number]

function makeMaterial(shared: Record<string, THREE.IUniform>, ring: Record<string, THREE.IUniform>) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.68, metalness: 0, envMapIntensity: 0.25, side: THREE.DoubleSide })
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, air, fireUniforms, shared, ring, { uLeafSunDir: air.uHazeSunDir, uLeafSun: air.uSunColor })

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX_PARS}`)
      .replace('#include <beginnormal_vertex>', VERTEX_MAIN)
      .replace('#include <begin_vertex>', 'vec3 transformed = bladePos;')

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        uniform vec3 uLeafSunDir;
        uniform vec3 uLeafSun;
        varying vec3 vGrass;
        varying vec3 vGlow;
        varying vec3 vBaked;`,
      )
      .replace('#include <map_fragment>', 'diffuseColor.rgb = vGrass;')
      // La normal ya viene de cara a la cámara: three no tiene que darle la vuelta.
      .replace(
        '#include <normal_fragment_begin>',
        /* glsl */ `float faceDirection = 1.0;
        vec3 normal = normalize(vNormal);
        vec3 nonPerturbedNormal = normal;`,
      )
      .replace(
        '#include <lights_fragment_begin>',
        // El sol llega con la sombra de los árboles horneada en el suelo.
        THREE.ShaderChunk.lights_fragment_begin.replace(
          'getDirectionalLightInfo( directionalLight, directLight );',
          'getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color *= vBaked.y;',
        ),
      )
      .replace(
        '#include <aomap_fragment>',
        /* glsl */ `reflectedLight.indirectDiffuse *= vBaked.x;
        reflectedLight.indirectSpecular *= vBaked.x;
        reflectedLight.directSpecular *= vBaked.z;`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        totalEmissiveRadiance += vGlow;
        // A contraluz la paja se enciende.
        vec3 sunView = normalize((viewMatrix * vec4(uLeafSunDir, 0.0)).xyz);
        float back = pow(max(dot(normalize(vViewPosition), -sunView), 0.0), 3.0);
        totalEmissiveRadiance += diffuseColor.rgb * uLeafSun * back * 0.55 * vBaked.y * vBaked.z;`,
      )
  }
  mat.customProgramCacheKey = () => 'hierba'
  return mat
}

/**
 * La alfombra de pasto seco de la loma del bombero. No hay lista de briznas: cada una se coloca en el
 * shader a partir de su número, sobre una cuadrícula que sigue a la cámara, y
 * lee del suelo su altura, su sombra y la hora a la que le llega el fuego. Son
 * tres anillos: cerca, briznas finas y curvas; lejos, menos y más anchas, hasta
 * que toma el relevo el pasto pintado en la textura del suelo. Solo crece en la
 * loma (groundCover.ts): es el único suelo que se ve de cerca.
 *
 * La idea es la de «Ghost of Tsushima» (GDC 2021), sin compute shaders.
 */
export function Grass() {
  const [soil, baked] = useTexture([textures.terrain('albedo', '1k'), textures.terrain('light', '1k')])

  const rings = useMemo(() => {
    soil.colorSpace = THREE.SRGBColorSpace
    const field = groundField()
    const ground = new THREE.DataTexture(field.data, field.n + 1, field.n + 1, THREE.RGFormat, THREE.FloatType)
    ground.needsUpdate = true

    const shared = {
      uGround: { value: ground },
      uGroundDim: { value: new THREE.Vector3(field.half, field.cell, field.n) },
      uSoil: { value: soil },
      uBaked: { value: baked },
      uWindDir: { value: new THREE.Vector2(WIND.x, WIND.z) },
      uFF: { value: new THREE.Vector2(FF_POS.x, FF_POS.z) },
      ...gustUniforms,
      uTip1: { value: new THREE.Color('#e3d6a4') },
      uTip2: { value: new THREE.Color('#d3b46e') },
      uTip3: { value: new THREE.Color('#aba57a') },
      uRoot: { value: new THREE.Color('#8b7848') },
    }

    const reach = quality.grassRings.map((config) => ((config.cell * config.side) / 2) * GRASS_REACH)
    return quality.grassRings.map((config: RingConfig, i) => {
      const extent = (config.cell * config.side) / 2
      const far = reach[i]
      const near = far * FADE_START
      // Donde acaba el anillo anterior empieza este.
      const from = i > 0 ? reach[i - 1] : -1
      const scale = config.cell / REFERENCE_CELL
      const uniforms = {
        uCenter: { value: new THREE.Vector2() },
        // Lejos hay menos briznas: cada una es más ancha y algo más alta.
        uRing: { value: new THREE.Vector4(config.cell, config.side, Math.pow(scale, 0.8), 1 + 0.12 * i) },
        uFade: { value: new THREE.Vector4(from < 0 ? -2 : from * FADE_START, from < 0 ? -1 : from, near, far) },
      }
      const mesh = new THREE.Mesh(bladeGeometry(config.segments, config.side * config.side), makeMaterial(shared, uniforms))
      mesh.frustumCulled = false
      mesh.layers.set(AIR_LAYER) // el mapa de la tableta no dibuja la hierba
      return { mesh, extent, far, center: uniforms.uCenter.value }
    })
  }, [soil, baked])

  const forward = useMemo(() => new THREE.Vector3(), [])

  useFrame(({ camera }) => {
    camera.getWorldDirection(forward)
    const { x, z } = camera.position
    const above = camera.position.y - heightAt(x, z)
    const toMound = Math.hypot(x - FF_POS.x, z - FF_POS.z) - MOUND.end - 8
    for (const ring of rings) {
      // Desde el aire, o lejos de la loma, no hay brizna que dibujar.
      ring.mesh.visible = above < ring.far && toMound < ring.far
      const ahead = ring.extent * LOOK_AHEAD
      ring.center.set(x + forward.x * ahead, z + forward.z * ahead)
    }
  })

  return (
    <group>
      {rings.map((ring, i) => (
        <primitive key={i} object={ring.mesh} />
      ))}
    </group>
  )
}
