import * as THREE from 'three'

/**
 * Uniforms compartidos por todo lo que arde. Se actualizan una vez por frame
 * desde <Experience>; todos los materiales parcheados leen los mismos objetos.
 */
export const fireUniforms = {
  /** Hora del frente (h). Una celda con aArrival < uFront ya ha ardido. */
  uFront: { value: -1 },
  uTime: { value: 0 },
  /** Horas que tarda en consumirse una celda. */
  uBurn: { value: 1.4 },
  /** 0 → 1: muestra las isócronas del modelo sobre el terreno. */
  uIso: { value: 0 },
  /** Horas de previsión que se pintan por delante del frente (en cian). */
  uForecast: { value: 0 },
}

type Options = {
  charColor: THREE.ColorRepresentation
  /** Solo el terreno dibuja isócronas y previsión. */
  isochrones?: boolean
  /** La copa se encoge al quemarse: queda el esqueleto del árbol. */
  shrink?: boolean
  /** Intensidad de la llama (el terreno arde más bajo que las copas). */
  flame?: number
  /** Fracción de uBurn que dura la llama viva. */
  flameLength?: number
}

/**
 * Parchea un MeshStandardMaterial para que arda según el atributo `aArrival`
 * (horas de llegada del fuego, por vértice o por instancia).
 */
export function makeFireMaterial(
  params: THREE.MeshStandardMaterialParameters,
  { charColor, isochrones = false, shrink = false, flame = 2.2, flameLength = 0.5 }: Options,
) {
  const mat = new THREE.MeshStandardMaterial({ flatShading: true, ...params })
  const uChar = { value: new THREE.Color(charColor) }
  const uFlame = { value: flame }
  const uFlameLen = { value: flameLength }

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, fireUniforms, { uChar, uFlame, uFlameLen })

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        attribute float aArrival;
        uniform float uFront;
        uniform float uBurn;
        varying float vArrival;`,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        vArrival = aArrival;
        ${
          shrink
            ? /* glsl */ `
        float burntV = smoothstep(0.03, uBurn * 0.8, uFront - aArrival);
        float crown = smoothstep(0.6, 1.2, position.y);
        transformed.xz *= mix(1.0, 0.35, burntV * crown);
        transformed.y *= mix(1.0, 0.85, burntV);`
            : ''
        }`,
      )

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        uniform float uFront;
        uniform float uTime;
        uniform float uBurn;
        uniform float uIso;
        uniform float uForecast;
        uniform vec3 uChar;
        uniform float uFlame;
        uniform float uFlameLen;
        varying float vArrival;`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        float since = uFront - vArrival;
        float burning = smoothstep(0.0, 0.04, since) * (1.0 - smoothstep(uBurn * uFlameLen * 0.3, uBurn * uFlameLen, since));
        float burnt = smoothstep(0.03, uBurn * 0.5, since);
        diffuseColor.rgb = mix(diffuseColor.rgb, uChar, burnt);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        float flick = 0.75 + 0.25 * sin(uTime * 17.0 + vArrival * 3.1) * sin(uTime * 9.3 + vArrival * 1.7);
        vec3 fireCol = mix(vec3(1.0, 0.22, 0.02), vec3(1.0, 0.72, 0.25), flick);
        totalEmissiveRadiance += fireCol * burning * uFlame * flick;
        float embers = burnt * (1.0 - burning) * (1.0 - smoothstep(uBurn, uBurn * 5.0, since));
        totalEmissiveRadiance += vec3(0.9, 0.12, 0.0) * embers * 0.25;
        ${
          isochrones
            ? /* glsl */ `
        // Isócronas cada hora por detrás del frente: la lectura del modelo.
        float w = fwidth(vArrival) * 1.2;
        float hourLine = 1.0 - smoothstep(0.0, w, abs(fract(vArrival + 0.5) - 0.5));
        float behind = step(vArrival, uFront) * step(0.0, vArrival);
        totalEmissiveRadiance += vec3(1.0, 0.55, 0.2) * hourLine * behind * uIso * 0.9;
        // Previsión: las próximas horas por delante del frente, en cian.
        float ahead = step(uFront, vArrival) * (1.0 - smoothstep(uFront + uForecast * 0.6, uFront + uForecast, vArrival));
        totalEmissiveRadiance += vec3(0.25, 0.85, 1.0) * (hourLine * 1.4 + 0.06) * ahead * step(0.01, uForecast);`
            : ''
        }`,
      )
  }
  mat.customProgramCacheKey = () => `fire-${isochrones ? 'iso' : ''}-${shrink ? 'shrink' : ''}`
  return mat
}
