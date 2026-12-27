/**
 * Nivel de calidad según el dispositivo. Se decide una vez al cargar.
 *
 * - high: ordenador. Texturas de 4K, antialiasing MSAA, vegetación con detalle.
 * - low: tabletas y móviles (pantalla táctil o poca memoria). Texturas de 2K,
 *   menos resolución y solo el nivel de detalle lejano de los árboles.
 *
 * Se puede forzar con ?q=low o ?q=high para probar.
 */
export type Tier = 'high' | 'low'

function detect(): Tier {
  if (typeof window === 'undefined') return 'high'
  const forced = new URLSearchParams(window.location.search).get('q')
  if (forced === 'low' || forced === 'high') return forced
  const touch = window.matchMedia('(pointer: coarse)').matches
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8
  return touch || memory <= 4 ? 'low' : 'high'
}

export const tier: Tier = detect()
const high = tier === 'high'

/**
 * La alfombra de hierba: tres anillos alrededor de la cámara, del más denso al
 * más ralo. `cell` es la separación entre briznas (m), `side` las briznas por
 * lado de la cuadrícula y `segments` los tramos de cada brizna.
 */
const grassRings = high
  ? [
      { cell: 0.075, side: 340, segments: 4 },
      { cell: 0.15, side: 340, segments: 2 },
      { cell: 0.3, side: 340, segments: 1 },
    ]
  : [
      { cell: 0.11, side: 170, segments: 3 },
      { cell: 0.22, side: 170, segments: 2 },
      { cell: 0.44, side: 170, segments: 1 },
    ]
/** Hasta dónde llega un anillo, en semilados de su cuadrícula: lo que cabe sin que se vea el borde. */
export const GRASS_REACH = 1.2
const lastRing = grassRings[grassRings.length - 1]

export const quality = {
  tier,
  /** Límites de densidad de píxeles del canvas. */
  dpr: (high ? [1, 2] : [1, 1.5]) as [number, number],
  /** Muestras de antialiasing del postproceso (0 = sin MSAA). */
  msaa: high ? 4 : 0,
  /** Lado del mapa de sombras en tiempo real (solo el bombero). */
  shadowMap: high ? 2048 : 1024,
  terrainSegments: high ? 320 : 200,
  /** Multiplica la distancia a la que los árboles pasan al modelo simple. */
  lodDistance: high ? 1 : 0.4,
  /** Fracción de matas de pasto que se dibujan. */
  grass: high ? 1 : 0.45,
  grassRings,
  /** Distancia a la cámara (m) a la que se acaba la hierba y sigue solo el suelo. */
  grassFar: ((lastRing.cell * lastRing.side) / 2) * GRASS_REACH,
  anisotropy: high ? 8 : 2,
  /** Humo, haz del frontal y llamarada del Acto I como volumen (scene/volume). En el nivel bajo, carteles. */
  volumetric: high,
}

const BASE = `${import.meta.env.BASE_URL}textures/`

/**
 * Texturas con variantes. El suelo son tres: la luz horneada (4k/2k/1k), la foto
 * cenital de todo el valle (2k/1k) y la del centro, con más detalle (4k/2k).
 */
export const textures = {
  terrain: (name: 'albedo' | 'light', size?: '4k' | '2k' | '1k') => {
    const best = name === 'light' ? (high ? '4k' : '2k') : high ? '2k' : '1k'
    return `${BASE}terrain_${name}_${size ?? best}.${name === 'light' ? 'jpg' : 'webp'}`
  },
  terrainCentre: () => `${BASE}terrain_centre_${high ? '4k' : '2k'}.webp`,
  detail: (name: string) => `${BASE}${name}_${high ? 'hi' : 'lo'}.webp`,
  file: (name: string) => `${BASE}${name}`,
}
