import { useFrame } from '@react-three/fiber'
import { useControls } from 'leva'
import { fireHours, opening } from '../lib/timeline'
import { ramp, scroll } from '../store'
import { ApertureSet } from './ApertureSet'
import { Atmosphere } from './Atmosphere'
import { BlindAir } from './BlindAir'
import { CameraRig } from './CameraRig'
import { Effects } from './Effects'
import { Embers } from './Embers'
import { Firefighter } from './Firefighter'
import { Terrain } from './Terrain'
import { Vegetation } from './Vegetation'
import { fireUniforms } from './fireMaterial'

export function Experience() {
  const { forzar, progreso } = useControls('Scroll', {
    forzar: false,
    progreso: { value: 0.3, min: 0, max: 1, step: 0.001 },
  })

  useFrame((state) => {
    scroll.override = forzar ? progreso : -1
    fireUniforms.uTime.value = state.clock.elapsedTime
    fireUniforms.uFront.value = fireHours(scroll.smooth)
    // La tableta los muestra desde que se enciende; antes nadie puede verlos.
    const data = ramp(opening.s, 4.5, 4.8)
    fireUniforms.uIso.value = data
    fireUniforms.uForecast.value = data * 3
  })

  return (
    <>
      <CameraRig />
      <Atmosphere />
      <Terrain />
      <ApertureSet />
      <Vegetation />
      <Embers />
      <BlindAir />
      <Firefighter />
      <Effects />
    </>
  )
}
