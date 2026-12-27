/**
 * Estado compartido entre el DOM y la escena 3D.
 *
 * Es un objeto mutable a propósito: el scroll cambia 60 veces por segundo y no
 * queremos re-renderizar React por ello. La escena lo lee en `useFrame` y el
 * HUD en su propio requestAnimationFrame.
 */
export const scroll = {
  /** Progreso real del scroll, 0 → 1 (lo escribe Lenis). */
  progress: 0,
  /** Progreso amortiguado que usa la escena (lo escribe CameraRig). */
  smooth: 0,
  /** Si es >= 0, fuerza el progreso (panel de depuración). */
  override: -1,
  /**
   * Falso hasta que el usuario toca algo. Al recargar, el navegador devuelve la
   * página a donde estaba: mientras tanto la escena salta a ese punto en vez de
   * recorrer toda la historia desde el principio.
   */
  settled: false,
}

/** Rampa 0 → 1 entre a y b, suavizada. */
export function ramp(p: number, a: number, b: number) {
  const t = Math.min(1, Math.max(0, (p - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export const isDebug =
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('debug')
