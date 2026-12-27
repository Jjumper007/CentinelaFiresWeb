import { useFrame } from '@react-three/fiber'
import { useControls } from 'leva'
import { Suspense } from 'react'
import { fireHours, opening } from '../lib/timeline'
import { ramp, scroll } from '../store'
import { Atmosphere } from './Atmosphere'
import { BlindAir } from './BlindAir'
import { CameraRig } from './CameraRig'
import { Effects } from './Effects'
import { Embers } from './Embers'
import { GustSparks } from './GustSparks'
import { Fire } from './Fire'
import { Firefighter } from './Firefighter'
import { Grass } from './Grass'
import { Terrain } from './Terrain'
import { Vegetation } from './Vegetation'
import { fireUniforms } from './fireMaterial'

export function Experience() {
  const { forzar, progreso } = useControls('Scroll', {
    forzar: false,
    progreso: { value: 0.3, min: 0, max: 1, step: 0.001 },
  })

  useFrame((state) => {
    // Solo en desarrollo: deja la escena a mano en la consola (window.__r3f).
    if (import.meta.env.DEV) (window as unknown as { __r3f: unknown }).__r3f = state
    scroll.override = forzar ? progreso : -1
    fireUniforms.uTime.value = state.clock.elapsedTime
    fireUniforms.uFront.value = fireHours(scroll.smooth)
    // Los fuegos lejanos aparecen con la onda de color de la tableta.
    fireUniforms.uReveal.value = 1 - opening.blind
    // La tableta los muestra desde que se enciende; antes nadie puede verlos.
    const data = ramp(opening.s, 4.5, 4.8)
    fireUniforms.uIso.value = data
    fireUniforms.uForecast.value = data * 3
  })

  // Cada pieza espera solo a sus propios archivos: el bombero no espera al valle.
  return (
    <>
      <CameraRig />
      <Atmosphere />
      <Suspense fallback={null}>
        <Terrain />
      </Suspense>
      <Suspense fallback={null}>
        <Vegetation />
      </Suspense>
      <Suspense fallback={null}>
        <Grass />
      </Suspense>
      <Embers />
      <GustSparks />
      <BlindAir />
      {/* Las secuencias de humo y llamas pesan: llegan con la escena ya en marcha. */}
      <Suspense fallback={null}>
        <Fire />
      </Suspense>
      <Suspense fallback={null}>
        <Firefighter />
      </Suspense>
      <Effects />
    </>
  )
}
