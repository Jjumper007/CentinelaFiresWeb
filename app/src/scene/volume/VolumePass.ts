import { Pass } from 'postprocessing'
import * as THREE from 'three'
import { type FluidLayout, gridGlsl } from './fluid'

/**
 * Pasos del rayo. En el humo en suspensión empiezan cortos junto a la cámara
 * (el frontal está a un metro) y se alargan con la distancia; dentro de la caja
 * del fuego son cortos y todos iguales.
 */
const STEP_NEAR = 0.05
const STEP_GROWTH = 0.085
const FINE_STEPS = 52
const MAX_STEPS = 112

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`

/** Ajustes de aspecto. Se pueden tocar en caliente (panel de depuración). */
export const volumeLook = {
  /** Cuánto dispersa el humo la luz del frontal. */
  beam: 0.4,
  /** Humo en suspensión: fondo uniforme y jirones (opacidad por metro). */
  haze: 0.015,
  wisps: 0.2,
  /** Luz que le llega al humo de todas partes: sin ella, el humo sin alumbrar sería negro. */
  ambient: 0.05,
  /** Brillo de la llama y dureza de su núcleo. */
  fire: 11,
  firePower: 1.3,
  /** Cuánto se come el ruido fino los bordes de la llama (0 = masa lisa). */
  erode: 0.85,
  /** Opacidad de la llama (por metro). */
  flameDensity: 3,
  /** Opacidad del humo del fuego (por metro, a densidad 1). */
  smoke: 1.4,
  /** Cuánto alumbra la llama el humo de alrededor. */
  fireGlow: 0.3,
}

function marchFragment(layout: FluidLayout) {
  return /* glsl */ `
  uniform sampler2D uDepth;
  uniform mat4 uProjInv;
  uniform mat4 uCamWorld;
  uniform vec3 uCamPos;
  uniform vec2 uRes;
  uniform float uTime;
  uniform float uFrame;
  uniform float uRange;
  uniform vec2 uFog;

  uniform sampler3D uNoise;
  uniform float uAmbient;
  uniform float uMist;
  uniform float uWisps;
  uniform vec3 uAmbientLight;

  uniform vec3 uLampPos;
  uniform vec3 uLampDir;
  uniform vec3 uLampColor;
  uniform vec2 uLampCone;
  uniform float uLampRange;
  uniform float uLampDecay;

  uniform float uFire;
  uniform sampler2D uDye;
  uniform sampler2D uHeight;
  uniform vec3 uBoxMin;
  uniform vec2 uBoxY;
  uniform vec3 uFirePos;
  uniform float uFireLight;
  uniform float uFireGain;
  uniform float uFirePower;
  uniform float uErode;
  uniform float uFlameExt;
  uniform vec3 uFlow;
  uniform float uSmokeExt;

  ${gridGlsl(layout)}

  /** Henyey-Greenstein, normalizada para que la dispersión uniforme valga 1. */
  float phase(float c, float g) {
    float g2 = g * g;
    return (1.0 - g2) / pow(1.0 + g2 - 2.0 * g * c, 1.5);
  }
  float dither(vec2 p) {
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
  }
  vec3 fireRamp(float t) {
    // Rojo de incendio, no amarillo de hoguera: solo lo más caliente tira a naranja.
    vec3 c = mix(vec3(0.0), vec3(0.8, 0.008, 0.0), smoothstep(0.04, 0.26, t));
    c = mix(c, vec3(1.0, 0.045, 0.0), smoothstep(0.26, 0.5, t));
    c = mix(c, vec3(1.0, 0.11, 0.008), smoothstep(0.5, 0.78, t));
    return mix(c, vec3(1.0, 0.21, 0.02), smoothstep(0.78, 1.0, t));
  }

  void main() {
    vec2 uv = gl_FragCoord.xy / uRes;
    float depth = texture(uDepth, uv).r;
    vec4 view = uProjInv * vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
    view.xyz /= view.w;
    float sceneDist = length(view.xyz);
    vec3 rdView = view.xyz / sceneDist;
    vec3 rd = normalize(mat3(uCamWorld) * rdView);
    float tEnd = min(sceneDist, uRange);

    // Tramo del rayo que cruza la caja del fuego (entre el punto más bajo del
    // suelo y el techo sobre el más alto: la caja sigue la pendiente).
    float b0 = 1.0e9;
    float b1 = -1.0e9;
    if (uFire > 0.5) {
      vec3 lo = vec3(uBoxMin.x, uBoxY.x, uBoxMin.z);
      vec3 hi = vec3(uBoxMin.x + BOX.x, uBoxY.y, uBoxMin.z + BOX.z);
      vec3 inv = 1.0 / rd;
      vec3 ta = (lo - uCamPos) * inv;
      vec3 tb = (hi - uCamPos) * inv;
      vec3 tmin = min(ta, tb);
      vec3 tmax = max(ta, tb);
      b0 = max(max(tmin.x, tmin.y), max(tmin.z, 0.0));
      b1 = min(min(tmax.x, tmax.y), min(tmax.z, tEnd));
    }
    float dtFine = clamp((b1 - b0) / float(${FINE_STEPS}), 0.09, 0.32);
    float jitter = fract(dither(gl_FragCoord.xy) + uFrame * 0.61803399);

    vec3 col = vec3(0.0);
    float trans = 1.0;
    float t = 0.0;
    for (int i = 0; i < ${MAX_STEPS}; i++) {
      if (t >= tEnd || trans < 0.012) break;
      bool fine = t >= b0 && t < b1;
      float dtCoarse = ${STEP_NEAR.toFixed(3)} + ${STEP_GROWTH.toFixed(3)} * t;
      float dt = min(fine ? min(dtFine, dtCoarse) : dtCoarse, tEnd - t);
      // Un paso largo no se salta la entrada a la caja.
      if (!fine && t < b0) dt = min(dt, b0 - t + 0.002);
      float ts = t + dt * jitter;
      vec3 p = uCamPos + rd * ts;
      t += dt;

      // Humo en suspensión: dos escalas de ruido que derivan a distinto ritmo.
      float sigma = 0.0;
      if (uAmbient > 0.0) {
        float big = texture(uNoise, p * 0.085 + vec3(uTime * 0.011, -uTime * 0.004, uTime * 0.007)).r;
        float small = texture(uNoise, p * 0.27 + vec3(-uTime * 0.021, uTime * 0.012, 0.31)).g;
        float wisp = smoothstep(0.42, 0.8, big * 0.72 + small * 0.28);
        sigma = uAmbient * (uMist + uWisps * wisp);
      }

      // Humo y calor de la simulación.
      float temp = 0.0;
      float absorb = 0.0;
      float streak = 1.0;
      if (fine) {
        vec2 huv = (p.xz - uBoxMin.xz) / BOX.xz;
        if (huv.x > 0.0 && huv.x < 1.0 && huv.y > 0.0 && huv.y < 1.0) {
          float y = (p.y - uBoxMin.y - texture(uHeight, huv).r) / BOX.y;
          if (y > 0.0 && y < 1.0) {
            vec3 uvw = vec3(huv.x, y, huv.y);
            vec4 dye = trilinear(uDye, uvw);
            float wall = min(min(huv.x, 1.0 - huv.x), min(min(huv.y, 1.0 - huv.y), 1.0 - y));
            // Pegado al objetivo el fuego se desvanece: con las llamas encima
            // de la cámara no se vería al bombero, solo un color liso.
            float fade = smoothstep(0.0, 0.08, wall) * smoothstep(0.7, 2.4, ts);
            // Detalle fino que la rejilla no tiene: ruido que viaja con el aire
            // (uFlow) y se come los bordes de la llama, donde está menos
            // caliente. Así la masa de fuego se rompe en lenguas.
            vec3 q = vec3(p.x, p.y * 0.7, p.z) - uFlow;
            float lick = texture(uNoise, q * 0.8).g;
            float fine2 = texture(uNoise, q * 2.1 + 0.37).r;
            float detail = lick * 0.62 + fine2 * 0.38;
            float cut = (1.0 - detail) * uErode;
            // Vetas que corren con el aire: dentro de la masa de fuego unas
            // zonas lucen más que otras, y eso es lo que da sensación de racha.
            streak = mix(0.3, 1.6, smoothstep(0.3, 0.72, detail));
            temp = max(dye.g * fade - cut, 0.0) / (1.0 - cut * 0.6);
            sigma += dye.r * fade * (0.6 + 0.8 * lick) * uSmokeExt;
            // La llama no es del todo transparente: las de delante tapan a las de
            // detrás. Tapa, pero no refleja la luz del frontal como el humo.
            absorb = smoothstep(0.1, 0.6, temp) * uFlameExt;
          }
        }
      }

      if (sigma > 0.0005 || temp > 0.02) {
        // El frontal: un cono de luz que el humo deja ver. La lámpara no es un
        // punto: el cono nace un poco por detrás, así que sale de ella con el
        // ancho de su cristal y no como una aguja.
        vec3 toP = p - uLampPos;
        float d = max(length(toP), 0.35);
        vec3 l = toP / d;
        float cone = smoothstep(uLampCone.x, uLampCone.y, dot(normalize(toP + uLampDir * 0.28), uLampDir))
          * smoothstep(0.0, 0.06, dot(toP, uLampDir));
        float fall = 1.0 - pow(min(d / uLampRange, 1.0), 4.0);
        float lamp = cone * fall * fall / pow(d, uLampDecay);
        float c = dot(l, -rd);
        vec3 light = uLampColor * lamp * mix(phase(c, 0.6), phase(c, -0.3), 0.5);
        // La llama alumbra el humo que la rodea.
        vec3 toFire = p - uFirePos;
        light += vec3(1.0, 0.27, 0.05) * uFireLight / (dot(toFire, toFire) + 2.5);

        // Lo que más luce es la piel de la llama, donde el gas caliente toca el
        // aire; el interior, sin oxígeno, brilla menos. Eso dibuja las lenguas.
        float skin = smoothstep(0.06, 0.42, temp) * mix(1.0, 0.3, smoothstep(0.65, 1.15, temp));
        vec3 emit = fireRamp(min(temp, 1.0)) * pow(min(temp, 1.0), uFirePower) * skin * streak * uFireGain;
        // La niebla de la escena también tapa el humo lejano.
        float clear = 1.0 - smoothstep(uFog.x, uFog.y, ts * -rdView.z);
        col += trans * ((light * sigma * 0.0796 + emit) * dt + uAmbientLight * (1.0 - exp(-sigma * dt))) * clear;
        trans *= exp(-(sigma + absorb) * dt);
      }
    }
    gl_FragColor = vec4(col, 1.0 - trans);
  }
  `
}

const COMPOSITE_FRAGMENT = /* glsl */ `
  uniform sampler2D uInput;
  uniform sampler2D uVolume;
  uniform sampler2D uDepth;
  uniform vec2 uVolRes;
  uniform vec2 uNearFar;
  varying vec2 vUv;

  float viewDepth(vec2 uv) {
    float d = texture(uDepth, uv).r;
    return uNearFar.x * uNearFar.y / (uNearFar.y - d * (uNearFar.y - uNearFar.x));
  }

  void main() {
    vec4 scene = texture(uInput, vUv);
    // El volumen está a media resolución. Al ampliarlo se suaviza (borra el
    // punteado del muestreo) y cada píxel toma sobre todo de los vecinos que
    // están a su misma profundidad: así el borde del bombero no se emborrona
    // contra las llamas.
    float z = viewDepth(vUv);
    vec2 f = vUv * uVolRes - 0.5;
    vec2 base = floor(f + 0.5);
    vec4 sum = vec4(0.0);
    float total = 0.0;
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 cell = base + vec2(float(i), float(j));
        vec2 tuv = (cell + 0.5) / uVolRes;
        vec2 off = cell - f;
        float ws = exp(-dot(off, off) * 0.9);
        float wd = 1.0 / (0.02 + abs(viewDepth(tuv) - z) / z * 12.0);
        sum += texture(uVolume, tuv) * (ws * wd + 1.0e-5);
        total += ws * wd + 1.0e-5;
      }
    }
    vec4 vol = sum / total;
    gl_FragColor = vec4(scene.rgb * (1.0 - vol.a) + vol.rgb, scene.a);
  }
`

/**
 * Dibuja el aire del Acto I como un volumen: humo en suspensión que deja ver el
 * haz del frontal, y la llamarada simulada (scene/volume/fluid.ts). Va entre el
 * render de la escena y el bloom, así que las llamas brillan como cualquier
 * otra luz. Se calcula a media resolución y se amplía respetando la profundidad.
 */
export class VolumePass extends Pass {
  readonly uniforms: Record<string, THREE.IUniform>
  /** La cámara con la que se ha dibujado la escena. */
  viewCamera: THREE.PerspectiveCamera | null = null
  /**
   * Lo que se dibuja después del volumen, por delante de él: las pavesas, que
   * si fueran en la escena quedarían tapadas por las llamas. Como aquí no hay
   * profundidad de la escena, sus materiales la comparan a mano con `sceneDepth`.
   */
  readonly overlay = new THREE.Scene()
  readonly sceneDepth = { value: null as THREE.Texture | null }
  readonly sceneSize = { value: new THREE.Vector2(1, 1) }

  private marchMaterial: THREE.ShaderMaterial
  private compositeMaterial: THREE.ShaderMaterial
  private target: THREE.WebGLRenderTarget
  private depthTexture: THREE.Texture | null = null
  private frame = 0
  private resolution: number
  private fullSize = new THREE.Vector2(1, 1)

  /** `resolution`: fracción del tamaño de pantalla a la que se calcula el volumen. */
  constructor(layout: FluidLayout, noise: THREE.Data3DTexture, height: THREE.Texture, resolution = 0.5) {
    super('VolumePass')
    this.needsDepthTexture = true
    this.resolution = resolution

    this.uniforms = {
      uDepth: { value: null },
      uProjInv: { value: new THREE.Matrix4() },
      uCamWorld: { value: new THREE.Matrix4() },
      uCamPos: { value: new THREE.Vector3() },
      uRes: { value: new THREE.Vector2(1, 1) },
      uTime: { value: 0 },
      uFrame: { value: 0 },
      uRange: { value: 18 },
      uFog: { value: new THREE.Vector2(2, 17) },
      uNoise: { value: noise },
      uAmbient: { value: 1 },
      uMist: { value: volumeLook.haze },
      uWisps: { value: volumeLook.wisps },
      uAmbientLight: { value: new THREE.Color(1, 0.96, 0.9).multiplyScalar(volumeLook.ambient) },
      uLampPos: { value: new THREE.Vector3() },
      uLampDir: { value: new THREE.Vector3(0, 0, 1) },
      uLampColor: { value: new THREE.Color(0, 0, 0) },
      uLampCone: { value: new THREE.Vector2(0.93, 0.99) },
      uLampRange: { value: 22 },
      uLampDecay: { value: 1.4 },
      uFire: { value: 0 },
      uDye: { value: null },
      uHeight: { value: height },
      uBoxMin: { value: new THREE.Vector3() },
      uBoxY: { value: new THREE.Vector2() },
      uFirePos: { value: new THREE.Vector3() },
      uFireLight: { value: 0 },
      uFireGain: { value: volumeLook.fire },
      uFirePower: { value: volumeLook.firePower },
      uErode: { value: volumeLook.erode },
      uFlameExt: { value: volumeLook.flameDensity },
      uFlow: { value: new THREE.Vector3() },
      uSmokeExt: { value: volumeLook.smoke },
    }

    this.marchMaterial = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: marchFragment(layout),
      uniforms: this.uniforms,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
      toneMapped: false,
    })
    this.compositeMaterial = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: COMPOSITE_FRAGMENT,
      uniforms: {
        uInput: { value: null },
        uVolume: { value: null },
        uDepth: { value: null },
        uVolRes: { value: new THREE.Vector2(1, 1) },
        uNearFar: { value: new THREE.Vector2(0.1, 3200) },
      },
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
      toneMapped: false,
    })
    this.target = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      stencilBuffer: false,
      generateMipmaps: false,
      colorSpace: THREE.NoColorSpace,
    })
    this.compositeMaterial.uniforms.uVolume.value = this.target.texture
    this.fullscreenMaterial = this.marchMaterial
  }

  override getDepthTexture() {
    return this.depthTexture as THREE.Texture
  }

  override setDepthTexture(depthTexture: THREE.Texture | null) {
    this.depthTexture = depthTexture
    this.sceneDepth.value = depthTexture
    this.uniforms.uDepth.value = depthTexture
    this.compositeMaterial.uniforms.uDepth.value = depthTexture
  }

  /** Cambia la fracción de resolución a la que se calcula el volumen. */
  setResolution(resolution: number) {
    this.resolution = resolution
    this.setSize(this.fullSize.x, this.fullSize.y)
  }

  override setSize(width: number, height: number) {
    this.fullSize.set(width, height)
    this.sceneSize.value.set(width, height)
    const w = Math.max(1, Math.round(width * this.resolution))
    const h = Math.max(1, Math.round(height * this.resolution))
    this.target.setSize(w, h)
    this.uniforms.uRes.value.set(w, h)
    this.compositeMaterial.uniforms.uVolRes.value.set(w, h)
  }

  override render(renderer: THREE.WebGLRenderer, inputBuffer: THREE.WebGLRenderTarget, outputBuffer: THREE.WebGLRenderTarget) {
    const camera = this.viewCamera
    const composite = this.compositeMaterial.uniforms
    composite.uInput.value = inputBuffer.texture
    if (camera && this.depthTexture) {
      const u = this.uniforms
      u.uProjInv.value.copy(camera.projectionMatrixInverse)
      u.uCamWorld.value.copy(camera.matrixWorld)
      u.uCamPos.value.setFromMatrixPosition(camera.matrixWorld)
      u.uFrame.value = this.frame = (this.frame + 1) % 64
      composite.uNearFar.value.set(camera.near, camera.far)

      this.fullscreenMaterial = this.marchMaterial
      renderer.setRenderTarget(this.target)
      renderer.render(this.scene, this.camera)
    }
    this.fullscreenMaterial = this.compositeMaterial
    renderer.setRenderTarget(this.renderToScreen ? null : outputBuffer)
    renderer.render(this.scene, this.camera)
    if (camera && this.depthTexture && this.overlay.children.length > 0) {
      const autoClear = renderer.autoClear
      renderer.autoClear = false
      renderer.render(this.overlay, camera)
      renderer.autoClear = autoClear
    }
  }

  override dispose() {
    this.marchMaterial.dispose()
    this.compositeMaterial.dispose()
    this.target.dispose()
  }
}
