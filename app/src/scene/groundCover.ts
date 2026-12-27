/**
 * Dónde crece la hierba de verdad (las briznas de Grass.tsx): en la loma del
 * bombero, que es el único suelo que la cámara ve de cerca. Fuera de ella el
 * pasto está pintado en la textura horneada del terreno.
 *
 * Lo comparten las briznas (que solo nacen aquí) y el suelo (que se oscurece
 * debajo de ellas).
 *
 * Los hashes no usan sin(): dan lo mismo en el shader de vértices y en el de
 * fragmentos, y en cualquier GPU.
 */
/** Radio (m) con hierba cerrada alrededor del bombero, y radio al que ya no queda ninguna. */
export const MOUND = { full: 38, end: 56 }

export const GROUND_COVER = /* glsl */ `
  vec4 hash42(vec2 p) {
    vec4 p4 = fract(vec4(p.xyxy) * vec4(0.1031, 0.1030, 0.0973, 0.1099));
    p4 += dot(p4, p4.wzxy + 33.33);
    return fract((p4.xxyz + p4.yzzw) * p4.zywx);
  }
  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x),
      mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }
  /** 1 = hierba cerrada, 0 = sin briznas. p y centre en metros (x, z). */
  float grassCover(vec2 p, vec2 centre) {
    // El borde no es un círculo: entra y sale unos metros.
    float ragged = (vnoise(p * 0.09) - 0.5) * 12.0 + (vnoise(p * 0.45 + 3.0) - 0.5) * 3.0;
    return 1.0 - smoothstep(${MOUND.full.toFixed(1)}, ${MOUND.end.toFixed(1)}, distance(p, centre) + ragged);
  }
`
