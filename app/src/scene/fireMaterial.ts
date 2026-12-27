/**
 * Uniforms compartidos por todo lo que arde. Se actualizan una vez por frame
 * desde <Experience>; el suelo, la vegetación, las llamas y las pavesas leen
 * los mismos objetos.
 */
export const fireUniforms = {
  /** Hora del frente (h). Un punto con llegada < uFront ya ha ardido. */
  uFront: { value: -1 },
  uTime: { value: 0 },
  /** Horas que tarda en consumirse un punto. */
  uBurn: { value: 1.4 },
  /** 0 → 1: muestra las isócronas del modelo sobre el terreno. */
  uIso: { value: 0 },
  /** Horas de previsión que se pintan por delante del frente (en cian). */
  uForecast: { value: 0 },
  /** Cuánto ilumina el fuego lo que tiene cerca (más de noche). */
  uFireGlow: { value: 0.5 },
  /** Fuerza del viento sobre la vegetación (m de vaivén en la copa). */
  uWind: { value: 0.07 },
  /** 0 → 1: el mundo ya está revelado. A ciegas no se ven las llamas ni las pavesas lejanas. */
  uReveal: { value: 0 },
}
