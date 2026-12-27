import * as THREE from 'three'
import type { VolumePass } from './VolumePass'

/**
 * Lo que comparten el volumen del Acto I y el resto de la escena. Es un objeto
 * mutable, como `opening`: se escribe y se lee en `useFrame`.
 */
export const blindVolume = {
  /**
   * El volumen está en marcha. Sustituye a los carteles de humo (BlindAir), al
   * cono del frontal (Firefighter) y a la llamarada de carteles (Fire).
   */
  on: false,
  /** El pase que lo dibuja, mientras existe. Lo que deba verse por delante del fuego se cuelga de su `overlay`. */
  pass: null as VolumePass | null,
  /** El frontal del bombero, en el mundo. Lo escribe Firefighter. */
  lamp: {
    position: new THREE.Vector3(),
    direction: new THREE.Vector3(0, 0, 1),
    color: new THREE.Color('#dfe7f2'),
    intensity: 0,
    angle: 0.36,
    penumbra: 0.6,
    distance: 22,
    decay: 1.4,
  },
}
