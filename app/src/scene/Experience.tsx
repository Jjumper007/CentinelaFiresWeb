import { useFrame } from '@react-three/fiber'
import { useControls } from 'leva'
import { FIRE_END, fireHours, ramp, scroll } from '../store'
import { Atmosphere } from './Atmosphere'
import { CameraRig } from './CameraRig'
import { Effects } from './Effects'
import { Embers } from './Embers'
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
    const p = scroll.smooth
    fireUniforms.uTime.value = state.clock.elapsedTime
    fireUniforms.uFront.value = fireHours(p)
    // Capítulo "Predecir": aparecen las isócronas y la previsión a 3 h.
    fireUniforms.uIso.value = ramp(p, 0.46, 0.58)
    fireUniforms.uForecast.value = ramp(p, 0.52, 0.62) * 3 * (1 - ramp(p, FIRE_END, 1))
  })

  return (
    <>
      <CameraRig />
      <Atmosphere />
      <Terrain />
      <Vegetation />
      <Embers />
      <Effects />
    </>
  )
}
