import * as THREE from 'three'

/**
 * Simulación de humo y fuego en la tarjeta gráfica, con WebGL2.
 *
 * Es el mismo método que el ejemplo `webgpu_volume_fire` de three.js (advección
 * semilagrangiana, flotación, turbulencia de rotacional y proyección de presión
 * por Jacobi), pero sin shaders de cálculo: la rejilla 3D se guarda desplegada
 * en una textura 2D, una loseta por cada capa horizontal, y cada paso es un
 * triángulo que cubre esa textura.
 *
 * El espacio de la simulación está en metros: x y z como el mundo, y la altura
 * medida sobre el suelo (la caja sigue la pendiente del terreno).
 */

export type FluidLayout = {
  /** Celdas por eje. */
  nx: number
  ny: number
  nz: number
  /** Losetas (capas) por fila y por columna de la textura. */
  tilesX: number
  tilesY: number
  /** Tamaño de la textura desplegada. */
  width: number
  height: number
  /** Tamaño de la caja en metros. */
  size: THREE.Vector3
}

export function fluidLayout(size: THREE.Vector3, cell: number): FluidLayout {
  const nx = Math.round(size.x / cell)
  const ny = Math.round(size.y / cell)
  const nz = Math.round(size.z / cell)
  const tilesX = Math.ceil(Math.sqrt(ny))
  const tilesY = Math.ceil(ny / tilesX)
  return { nx, ny, nz, tilesX, tilesY, width: nx * tilesX, height: nz * tilesY, size: size.clone() }
}

/** GLSL común: pasar de celda 3D a téxel de la textura desplegada, y leerla con interpolación. */
export function gridGlsl(l: FluidLayout) {
  return /* glsl */ `
  const ivec3 GRID = ivec3(${l.nx}, ${l.ny}, ${l.nz});
  const ivec2 TILES = ivec2(${l.tilesX}, ${l.tilesY});
  const vec2 ATLAS = vec2(${l.width.toFixed(1)}, ${l.height.toFixed(1)});
  const vec3 BOX = vec3(${l.size.x.toFixed(3)}, ${l.size.y.toFixed(3)}, ${l.size.z.toFixed(3)});

  ivec3 cellAt(ivec2 px) {
    ivec2 tile = px / GRID.xz;
    ivec2 inTile = px - tile * GRID.xz;
    return ivec3(inTile.x, tile.y * TILES.x + tile.x, inTile.y);
  }
  ivec2 texelAt(ivec3 c) {
    return ivec2(c.y % TILES.x, c.y / TILES.x) * GRID.xz + c.xz;
  }
  /** Una celda exacta. Fuera de la caja devuelve la del borde. */
  vec4 cell(sampler2D t, ivec3 c) {
    return texelFetch(t, texelAt(clamp(c, ivec3(0), GRID - 1)), 0);
  }
  /** Interpolación trilineal: la tarjeta interpola dentro de la capa y aquí se mezclan dos capas. */
  vec4 trilinear(sampler2D t, vec3 uvw) {
    vec3 p = uvw * vec3(GRID);
    vec2 xz = clamp(p.xz, vec2(0.5), vec2(GRID.xz) - 0.5);
    float y = clamp(p.y - 0.5, 0.0, float(GRID.y - 1));
    float y0 = floor(y);
    float y1 = min(y0 + 1.0, float(GRID.y - 1));
    vec2 t0 = vec2(mod(y0, float(TILES.x)), floor(y0 / float(TILES.x)));
    vec2 t1 = vec2(mod(y1, float(TILES.x)), floor(y1 / float(TILES.x)));
    return mix(
      texture(t, (t0 * vec2(GRID.xz) + xz) / ATLAS),
      texture(t, (t1 * vec2(GRID.xz) + xz) / ATLAS),
      y - y0
    );
  }
  `
}

/** Ajustes del fuego. Se pueden tocar en caliente (panel de depuración). */
export const fluidSettings = {
  /** Empuje hacia arriba del aire caliente. */
  buoyancy: 10,
  /** Peso del humo frío. */
  weight: 0.4,
  turbulence: 5,
  /** Fracción de velocidad que se pierde por segundo. */
  damping: 0.5,
  /** Con qué rapidez arrastra el viento al aire (1/s). */
  windRate: 3,
  /** Humo que se disipa por segundo. */
  dissipation: 0.3,
  emitTemperature: 1.3,
  emitSmoke: 0.08,
  /** Altura (m) de la cortina de fuego, al empezar la llamarada y en su apogeo. */
  height: [0.9, 2.3] as [number, number],
  /** Calor que se pierde por segundo al empezar la llamarada y en su apogeo: cuanto menos, más larga la llama. */
  cooling: [2.6, 1.2] as [number, number],
  /** Media anchura (m) de la cortina de fuego, al empezar y en su apogeo. */
  halfWidth: [2.4, 4.6] as [number, number],
  /** Iteraciones de presión por fotograma (pares). */
  pressure: 6,
}

export type Emitter = {
  /** 0 → 1: cuánto arde. */
  amount: number
  /**
   * Centro del borde de ataque de la cortina de fuego, en metros dentro de la
   * caja (x, z). La cortina es perpendicular al viento y avanza con él.
   */
  centre: THREE.Vector2
  halfWidth: number
  /** Altura (m) de la cortina. */
  height: number
  /** Viento (m/s) en x y z. */
  wind: THREE.Vector2
  /** Calor que se pierde por segundo: cuanto menos, más larga la llama. */
  cooling: number
}

const VERTEX = /* glsl */ `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`

export class FluidSim {
  readonly layout: FluidLayout
  /** Verdadero mientras no queda nada dentro: no hace falta dibujarla. */
  empty = true

  readonly vel: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget]
  readonly dye: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget]
  readonly pres: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget]
  private scene = new THREE.Scene()
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private quad: THREE.Mesh
  private mat: Record<'advectVel' | 'divergence' | 'jacobi' | 'project' | 'advectDye' | 'clear', THREE.ShaderMaterial>
  private quiet = 0

  constructor(layout: FluidLayout, curl: THREE.Data3DTexture, noise: THREE.Data3DTexture) {
    this.layout = layout
    const target = (filter: THREE.MagnificationTextureFilter) => {
      const rt = new THREE.WebGLRenderTarget(layout.width, layout.height, {
        type: THREE.HalfFloatType,
        format: THREE.RGBAFormat,
        minFilter: filter,
        magFilter: filter,
        wrapS: THREE.ClampToEdgeWrapping,
        wrapT: THREE.ClampToEdgeWrapping,
        depthBuffer: false,
        stencilBuffer: false,
        generateMipmaps: false,
        colorSpace: THREE.NoColorSpace,
      })
      return rt
    }
    this.vel = [target(THREE.LinearFilter), target(THREE.LinearFilter)]
    this.dye = [target(THREE.LinearFilter), target(THREE.LinearFilter)]
    this.pres = [target(THREE.NearestFilter), target(THREE.NearestFilter)]

    const grid = gridGlsl(layout)
    const make = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
      new THREE.ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: grid + fragmentShader,
        uniforms,
        depthTest: false,
        depthWrite: false,
        blending: THREE.NoBlending,
        toneMapped: false,
      })

    const s = fluidSettings
    this.mat = {
      // 1) La velocidad se arrastra a sí misma y recibe las fuerzas.
      advectVel: make(
        /* glsl */ `
        uniform sampler2D uVel;
        uniform sampler2D uDye;
        uniform sampler3D uCurl;
        uniform float uDt;
        uniform float uTime;
        uniform float uBuoyancy;
        uniform float uWeight;
        uniform float uTurbulence;
        uniform float uDamping;
        uniform float uWindRate;
        uniform vec2 uWind;
        void main() {
          ivec3 c = cellAt(ivec2(gl_FragCoord.xy));
          vec3 uvw = (vec3(c) + 0.5) / vec3(GRID);
          vec3 here = cell(uVel, c).xyz;
          vec3 v = trilinear(uVel, uvw - here * uDt / BOX).xyz;
          vec4 dye = cell(uDye, c);
          float smoke = dye.r;
          float temp = dye.g;
          // El aire caliente sube; el humo frío pesa.
          v.y += (temp * uBuoyancy - smoke * uWeight) * uDt;
          // Remolinos: fuertes donde quema, suaves en todo el humo.
          vec3 p = uvw * BOX;
          vec3 rise = vec3(0.0, -uTime * 0.3, uTime * 0.07);
          vec3 hot = texture(uCurl, p / 2.6 + rise).xyz * 2.0 - 1.0;
          vec3 calm = texture(uCurl, p / 8.0 + rise * 0.25 + 0.37).xyz * 2.0 - 1.0;
          v += (hot * temp + calm * min(smoke, 1.0) * 0.3) * uTurbulence * 3.0 * uDt;
          // El viento empuja más cuanto más arriba: el suelo lo frena.
          float profile = 0.5 + 0.5 * smoothstep(0.0, 1.5, p.y);
          v.xz += (uWind * profile - v.xz) * uWindRate * uDt;
          v *= max(1.0 - uDamping * uDt, 0.0);
          // El suelo no deja pasar.
          if (c.y == 0) v.y = max(v.y, 0.0);
          gl_FragColor = vec4(v, 0.0);
        }`,
        {
          uVel: { value: null },
          uDye: { value: null },
          uCurl: { value: curl },
          uDt: { value: 0 },
          uTime: { value: 0 },
          uBuoyancy: { value: s.buoyancy },
          uWeight: { value: s.weight },
          uTurbulence: { value: s.turbulence },
          uDamping: { value: s.damping },
          uWindRate: { value: s.windRate },
          uWind: { value: new THREE.Vector2() },
        },
      ),
      // 2) Cuánto aire «sobra» en cada celda. Se guarda junto a la presión del
      // fotograma anterior, que sirve de punto de partida.
      divergence: make(
        /* glsl */ `
        uniform sampler2D uVel;
        uniform sampler2D uPres;
        void main() {
          ivec3 c = cellAt(ivec2(gl_FragCoord.xy));
          float below = c.y == 0 ? 0.0 : cell(uVel, c - ivec3(0, 1, 0)).y;
          float d = 0.5 * (
            cell(uVel, c + ivec3(1, 0, 0)).x - cell(uVel, c - ivec3(1, 0, 0)).x +
            cell(uVel, c + ivec3(0, 1, 0)).y - below +
            cell(uVel, c + ivec3(0, 0, 1)).z - cell(uVel, c - ivec3(0, 0, 1)).z
          );
          gl_FragColor = vec4(cell(uPres, c).x * 0.8, d, 0.0, 0.0);
        }`,
        { uVel: { value: null }, uPres: { value: null } },
      ),
      // 3) Presión por Jacobi. Los lados y el techo están abiertos (presión 0
      // fuera): por ahí sale el humo. El suelo es pared.
      jacobi: make(
        /* glsl */ `
        uniform sampler2D uPres;
        float pressure(ivec3 c) {
          if (c.x < 0 || c.x >= GRID.x || c.z < 0 || c.z >= GRID.z || c.y >= GRID.y) return 0.0;
          return cell(uPres, c).x;
        }
        void main() {
          ivec3 c = cellAt(ivec2(gl_FragCoord.xy));
          float sum =
            pressure(c + ivec3(1, 0, 0)) + pressure(c - ivec3(1, 0, 0)) +
            pressure(c + ivec3(0, 1, 0)) + pressure(c - ivec3(0, 1, 0)) +
            pressure(c + ivec3(0, 0, 1)) + pressure(c - ivec3(0, 0, 1));
          float d = cell(uPres, c).y;
          gl_FragColor = vec4((sum - d) / 6.0, d, 0.0, 0.0);
        }`,
        { uPres: { value: null } },
      ),
      // 4) Se resta el gradiente de presión: el aire deja de comprimirse.
      project: make(
        /* glsl */ `
        uniform sampler2D uVel;
        uniform sampler2D uPres;
        float pressure(ivec3 c) {
          if (c.x < 0 || c.x >= GRID.x || c.z < 0 || c.z >= GRID.z || c.y >= GRID.y) return 0.0;
          return cell(uPres, c).x;
        }
        void main() {
          ivec3 c = cellAt(ivec2(gl_FragCoord.xy));
          vec3 grad = 0.5 * vec3(
            pressure(c + ivec3(1, 0, 0)) - pressure(c - ivec3(1, 0, 0)),
            pressure(c + ivec3(0, 1, 0)) - pressure(c - ivec3(0, 1, 0)),
            pressure(c + ivec3(0, 0, 1)) - pressure(c - ivec3(0, 0, 1))
          );
          vec3 v = cell(uVel, c).xyz - grad;
          if (c.y == 0) v.y = max(v.y, 0.0);
          gl_FragColor = vec4(v, 0.0);
        }`,
        { uVel: { value: null }, uPres: { value: null } },
      ),
      // 5) El aire arrastra el humo y el calor, y el foco los repone.
      advectDye: make(
        /* glsl */ `
        uniform sampler2D uVel;
        uniform sampler2D uDye;
        uniform sampler3D uNoise;
        uniform float uDt;
        uniform float uTime;
        uniform float uCooling;
        uniform float uDissipation;
        uniform float uAmount;
        uniform vec2 uCentre;
        uniform float uHalfWidth;
        uniform vec2 uWind;
        uniform float uEmitTemp;
        uniform float uEmitSmoke;
        uniform float uEmitHeight;
        void main() {
          ivec3 c = cellAt(ivec2(gl_FragCoord.xy));
          vec3 uvw = (vec3(c) + 0.5) / vec3(GRID);
          vec3 back = uvw - cell(uVel, c).xyz * uDt / BOX;
          vec4 dye = trilinear(uDye, back);
          // Lo que entra desde fuera es aire limpio, y junto a las paredes el humo se va.
          bool inside = back.x > 0.0 && back.x < 1.0 && back.z > 0.0 && back.z < 1.0 && back.y < 1.0;
          float wall = min(min(uvw.x, 1.0 - uvw.x), min(min(uvw.z, 1.0 - uvw.z), 1.0 - uvw.y));
          float keep = inside ? 0.8 + 0.2 * smoothstep(0.0, 0.07, wall) : 0.0;
          float smoke = dye.r * max(1.0 - uDissipation * uDt, 0.0) * keep;
          float temp = dye.g * max(1.0 - uCooling * uDt, 0.0) * keep;

          // El foco: una cortina de fuego atravesada al viento, que la racha
          // trae de frente. No es pasto que arde hacia arriba: el calor nace a
          // la altura del cuerpo y avanza. Detrás deja el pasto ardiendo bajo.
          vec3 p = uvw * BOX;
          vec2 wdir = normalize(uWind + vec2(1e-4));
          vec2 d = p.xz - uCentre;
          float along = dot(d, wdir); // > 0: a sotavento, hacia donde sopla
          float across = dot(d, vec2(-wdir.y, wdir.x));
          float ragged = (texture(uNoise, vec3(p.xz * 0.21, 0.37)).r - 0.5) * 1.3
            + (texture(uNoise, vec3(p.xz * 0.8, uTime * 0.05)).g - 0.5) * 0.9;
          float a = along + ragged * 0.8;
          float curtain = smoothstep(-2.4, -1.0, a) * (1.0 - smoothstep(-0.2, 0.5, a));
          float trail = smoothstep(-7.0, -3.5, a) * (1.0 - smoothstep(-2.4, -1.0, a));
          float ends = 1.0 - smoothstep(uHalfWidth - 1.3, uHalfWidth, abs(across) + ragged);
          float patches = texture(uNoise, vec3(p.xz * 0.13, uTime * 0.09)).r;
          // Lenguas: el fuego no sale parejo, sino a chorros que cambian deprisa.
          // Sin esto el aire caliente lo llena todo y solo se ve un color liso.
          float tongues = texture(uNoise, vec3(p.x * 0.5, p.y * 0.7 + uTime * 0.6, p.z * 0.5)).g;
          float jets = smoothstep(0.42, 0.7, tongues);
          // La cortina tampoco es un muro: a tramos es más alta, a tramos se abre.
          float top = uEmitHeight * (0.5 + 0.8 * patches);
          float blaze = curtain * (1.0 - smoothstep(top * 0.55, top, p.y)) * smoothstep(0.2, 0.46, patches) * jets * 1.3;
          float ground = trail * (1.0 - smoothstep(0.15, 0.45, p.y)) * smoothstep(0.45, 0.65, patches) * (0.3 + 0.5 * tongues);
          float burn = (blaze + ground) * ends * uAmount;
          temp = max(temp, min(burn, 1.0) * uEmitTemp);
          smoke = max(smoke, min(burn, 1.0) * uEmitSmoke);
          gl_FragColor = vec4(smoke, min(temp, 2.0), 0.0, 1.0);
        }`,
        {
          uVel: { value: null },
          uDye: { value: null },
          uNoise: { value: noise },
          uDt: { value: 0 },
          uTime: { value: 0 },
          uCooling: { value: 2.5 },
          uDissipation: { value: s.dissipation },
          uAmount: { value: 0 },
          uCentre: { value: new THREE.Vector2() },
          uHalfWidth: { value: 1 },
          uWind: { value: new THREE.Vector2() },
          uEmitTemp: { value: s.emitTemperature },
          uEmitSmoke: { value: s.emitSmoke },
          uEmitHeight: { value: 1 },
        },
      ),
      clear: make(/* glsl */ `void main() { gl_FragColor = vec4(0.0); }`, {}),
    }

    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
    this.quad = new THREE.Mesh(geometry, this.mat.clear)
    this.quad.frustumCulled = false
    this.scene.add(this.quad)
  }

  /** Humo (rojo) y temperatura (verde) del fotograma actual. */
  get dyeTexture() {
    return this.dye[0].texture
  }

  private draw(gl: THREE.WebGLRenderer, material: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget) {
    this.quad.material = material
    gl.setRenderTarget(target)
    gl.render(this.scene, this.camera)
  }

  /** Deja la caja vacía. */
  clear(gl: THREE.WebGLRenderer) {
    const previous = gl.getRenderTarget()
    for (const rt of [...this.vel, ...this.dye, ...this.pres]) this.draw(gl, this.mat.clear, rt)
    gl.setRenderTarget(previous)
    this.empty = true
    this.quiet = 0
  }

  /**
   * Avanza un fotograma. Cuando el foco se apaga, sigue unos segundos hasta que
   * el humo se disipa y entonces se vacía y deja de trabajar.
   */
  step(gl: THREE.WebGLRenderer, dt: number, time: number, emitter: Emitter) {
    if (emitter.amount <= 0.001) {
      if (this.empty) return
      this.quiet += dt
      if (this.quiet > 7) return this.clear(gl)
    } else {
      this.quiet = 0
      this.empty = false
    }

    const s = fluidSettings
    const { advectVel, divergence, jacobi, project, advectDye } = this.mat
    const previous = gl.getRenderTarget()

    let u = advectVel.uniforms
    u.uVel.value = this.vel[0].texture
    u.uDye.value = this.dye[0].texture
    u.uDt.value = dt
    u.uTime.value = time
    u.uBuoyancy.value = s.buoyancy
    u.uWeight.value = s.weight
    u.uTurbulence.value = s.turbulence
    u.uDamping.value = s.damping
    u.uWindRate.value = s.windRate
    u.uWind.value.copy(emitter.wind)
    this.draw(gl, advectVel, this.vel[1])

    divergence.uniforms.uVel.value = this.vel[1].texture
    divergence.uniforms.uPres.value = this.pres[0].texture
    this.draw(gl, divergence, this.pres[1])
    this.pres.reverse()

    for (let i = 0; i < s.pressure; i++) {
      jacobi.uniforms.uPres.value = this.pres[0].texture
      this.draw(gl, jacobi, this.pres[1])
      this.pres.reverse()
    }

    project.uniforms.uVel.value = this.vel[1].texture
    project.uniforms.uPres.value = this.pres[0].texture
    this.draw(gl, project, this.vel[0])

    u = advectDye.uniforms
    u.uVel.value = this.vel[0].texture
    u.uDye.value = this.dye[0].texture
    u.uDt.value = dt
    u.uTime.value = time
    u.uCooling.value = emitter.cooling
    // Apagado el foco, el humo que queda se va deprisa: no debe verse desaparecer de golpe.
    u.uDissipation.value = emitter.amount > 0.001 ? s.dissipation : 1.6
    u.uAmount.value = emitter.amount
    u.uCentre.value.copy(emitter.centre)
    u.uHalfWidth.value = emitter.halfWidth
    u.uWind.value.copy(emitter.wind)
    u.uEmitTemp.value = s.emitTemperature
    u.uEmitSmoke.value = s.emitSmoke
    u.uEmitHeight.value = emitter.height
    this.draw(gl, advectDye, this.dye[1])
    this.dye.reverse()

    gl.setRenderTarget(previous)
  }

  dispose() {
    for (const rt of [...this.vel, ...this.dye, ...this.pres]) rt.dispose()
    for (const material of Object.values(this.mat)) material.dispose()
    this.quad.geometry.dispose()
  }
}
