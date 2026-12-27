import { useFrame, useThree } from '@react-three/fiber'
import { useControls } from 'leva'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { groundHeight } from '../../lib/ground'
import { quality } from '../../lib/quality'
import { ffPoint } from '../../lib/shot'
import { BURST_FRAMES as BURST, opening } from '../../lib/timeline'
import { ramp } from '../../store'
import { gust, gustSettings } from '../gust'
import { type Emitter, FluidSim, fluidLayout, fluidSettings } from './fluid'
import { curlNoiseTexture, smokeNoiseTexture } from './noise'
import { blindVolume } from './state'
import { VolumePass, volumeLook } from './VolumePass'

/** La caja donde se simula la llamarada: 12 × 12 m de suelo y 8 m de alto, en celdas de 12,5 cm. */
const BOX = new THREE.Vector3(12, 8, 12)
const CELL = 0.125
/**
 * Centro de la caja, en el marco del bombero (m hacia delante y a su derecha).
 * El fuego le llega desde 4,3 m por delante y 2 m a su izquierda, que es donde
 * nace la llama animada en Blender: la caja cubre ese lado y a la cámara, que
 * va a su espalda.
 */
const BOX_CENTRE = [2.35, -1.1] as const
const HEIGHT_RES = 64
/**
 * Red de seguridad para equipos justos: si con el volumen en marcha la media
 * pasa de SLOW_MS por fotograma, se baja un escalón. El último es apagarlo y
 * volver a los carteles.
 */
const SLOW_MS = 36
const WATCH_FRAMES = 50
const RESOLUTION_STEPS = [0.5, 0.35]

function build() {
  const layout = fluidLayout(BOX, CELL)
  const [cx, , cz] = ffPoint(BOX_CENTRE[0], BOX_CENTRE[1], 0)
  const min = new THREE.Vector3(cx - BOX.x / 2, 0, cz - BOX.z / 2)

  // El suelo bajo la caja: la simulación mide la altura sobre él.
  const ground = new Float32Array(HEIGHT_RES * HEIGHT_RES)
  let lo = Infinity
  let hi = -Infinity
  for (let j = 0; j < HEIGHT_RES; j++)
    for (let i = 0; i < HEIGHT_RES; i++) {
      const h = groundHeight(min.x + ((i + 0.5) / HEIGHT_RES) * BOX.x, min.z + ((j + 0.5) / HEIGHT_RES) * BOX.z)
      ground[j * HEIGHT_RES + i] = h
      lo = Math.min(lo, h)
      hi = Math.max(hi, h)
    }
  min.y = lo
  const half = new Uint16Array(ground.length)
  for (let i = 0; i < ground.length; i++) half[i] = THREE.DataUtils.toHalfFloat(ground[i] - lo)
  const height = new THREE.DataTexture(half, HEIGHT_RES, HEIGHT_RES, THREE.RedFormat, THREE.HalfFloatType)
  height.minFilter = height.magFilter = THREE.LinearFilter
  height.needsUpdate = true

  const noise = smokeNoiseTexture()
  const curl = curlNoiseTexture()
  const sim = new FluidSim(layout, curl, noise)
  const pass = new VolumePass(layout, noise, height)
  pass.uniforms.uBoxMin.value.copy(min)
  pass.uniforms.uBoxY.value.set(lo, hi + BOX.y)
  pass.enabled = false

  return {
    sim,
    pass,
    min,
    /** Vigilancia del rendimiento: escalón de resolución, fotogramas contados y tiempo acumulado. */
    watch: { step: 0, frames: -WATCH_FRAMES, time: 0, off: false },
    dispose() {
      sim.dispose()
      pass.dispose()
      noise.dispose()
      curl.dispose()
      height.dispose()
    },
  }
}

const emitter: Emitter = { amount: 0, centre: new THREE.Vector2(), halfWidth: 1, height: 1, wind: new THREE.Vector2(), cooling: 3 }
/** Cuánto ha corrido el aire (m): arrastra el detalle fino de las llamas en la dirección en que se mueven. */
const flow = new THREE.Vector3()

/**
 * El aire del Acto I como volumen: humo en suspensión, el haz del frontal y la
 * llamarada simulada. Devuelve el pase para ponerlo en el postproceso, delante
 * del bloom; `null` en el nivel bajo o si la tarjeta no puede (entonces siguen
 * los carteles de siempre).
 */
export function useBlindVolume() {
  const gl = useThree((s) => s.gl)
  const controls = useControls(
    'Volumen',
    {
      haz: { value: volumeLook.beam, min: 0, max: 4 },
      bruma: { value: volumeLook.haze, min: 0, max: 0.3 },
      jirones: { value: volumeLook.wisps, min: 0, max: 1.5 },
      ambiente: { value: volumeLook.ambient, min: 0, max: 0.4 },
      llama: { value: volumeLook.fire, min: 0, max: 80 },
      nucleo: { value: volumeLook.firePower, min: 0.5, max: 4 },
      humo: { value: volumeLook.smoke, min: 0, max: 8 },
      resplandor: { value: volumeLook.fireGlow, min: 0, max: 4 },
      flotacion: { value: fluidSettings.buoyancy, min: 0, max: 40 },
      turbulencia: { value: fluidSettings.turbulence, min: 0, max: 10 },
    },
    { collapsed: true },
  )

  const volume = useMemo(() => {
    if (!quality.volumetric) return null
    // La simulación se escribe en texturas de coma flotante.
    const floats = gl.extensions.has('EXT_color_buffer_float') || gl.extensions.has('EXT_color_buffer_half_float')
    return floats ? build() : null
  }, [gl])

  useEffect(() => {
    blindVolume.on = volume !== null && !volume.watch.off
    blindVolume.pass = volume?.pass ?? null
    // Solo en desarrollo: deja el volumen a mano en la consola.
    if (import.meta.env.DEV) (window as unknown as { __volume: unknown }).__volume = { volume, emitter, gust, gustSettings, fluidSettings, volumeLook }
    return () => {
      blindVolume.on = false
      blindVolume.pass = null
      // Lo liberado se vuelve a crear solo si React reutiliza el mismo volumen.
      volume?.dispose()
    }
  }, [volume])

  useEffect(() => {
    volumeLook.beam = controls.haz
    volumeLook.haze = controls.bruma
    volumeLook.wisps = controls.jirones
    volumeLook.ambient = controls.ambiente
    volumeLook.fire = controls.llama
    volumeLook.firePower = controls.nucleo
    volumeLook.smoke = controls.humo
    volumeLook.fireGlow = controls.resplandor
    fluidSettings.buoyancy = controls.flotacion
    fluidSettings.turbulence = controls.turbulencia
  }, [controls])

  // Después de todo lo que mueve la escena y antes del postproceso.
  useFrame((state, delta) => {
    if (!volume || volume.watch.off) return
    const { sim, pass, min, watch } = volume
    const { blind, frame } = opening
    const time = state.clock.elapsedTime

    // ¿Puede este equipo con el volumen? Los parones sueltos (cambiar de
    // pestaña, compilar shaders) no cuentan, ni los primeros fotogramas.
    if (pass.enabled && delta < 0.25) {
      if (watch.frames >= 0) watch.time += delta
      if (++watch.frames >= WATCH_FRAMES) {
        const slow = (watch.time / WATCH_FRAMES) * 1000 > SLOW_MS
        watch.frames = slow ? -WATCH_FRAMES : 0
        watch.time = 0
        if (slow && ++watch.step < RESOLUTION_STEPS.length) pass.setResolution(RESOLUTION_STEPS[watch.step])
        else if (slow) {
          // Ni así: se apaga y vuelven los carteles de humo y de llamas.
          watch.off = true
          pass.enabled = false
          blindVolume.on = false
          sim.clear(state.gl)
          return
        }
      }
    }

    // La llamarada: una racha de viento (scene/gust.ts) trae de frente una
    // cortina de fuego que nace unos metros por delante del bombero y le
    // envuelve.
    const burning = gust.burning
    const burst = gust.amount
    const firePos = gust.front
    emitter.amount = burning ? ramp(frame, BURST[0], BURST[0] + 16) : 0
    emitter.centre.set(firePos.x - min.x, firePos.z - min.z)
    emitter.halfWidth = THREE.MathUtils.lerp(fluidSettings.halfWidth[0], fluidSettings.halfWidth[1], burst)
    emitter.height = THREE.MathUtils.lerp(fluidSettings.height[0], fluidSettings.height[1], burst)
    emitter.cooling = THREE.MathUtils.lerp(fluidSettings.cooling[0], fluidSettings.cooling[1], burst)
    emitter.wind.copy(gust.dir).multiplyScalar(gust.speed)
    const dt = Math.min(delta, 1 / 30)
    sim.step(state.gl, dt, time, emitter)
    flow.x += emitter.wind.x * 0.6 * dt
    flow.y += 0.7 * dt
    flow.z += emitter.wind.y * 0.6 * dt

    const ambient = Math.pow(blind, 1.5)
    pass.enabled = ambient > 0.001 || !sim.empty
    if (!pass.enabled) return

    const u = pass.uniforms
    pass.viewCamera = state.camera as THREE.PerspectiveCamera
    u.uTime.value = time
    u.uAmbient.value = ambient
    u.uMist.value = volumeLook.haze
    u.uWisps.value = volumeLook.wisps
    u.uAmbientLight.value.setRGB(1, 0.96, 0.9).multiplyScalar(volumeLook.ambient)
    const fog = state.scene.fog as THREE.Fog | null
    if (fog) u.uFog.value.set(fog.near, fog.far)

    const { lamp } = blindVolume
    u.uLampPos.value.copy(lamp.position)
    u.uLampDir.value.copy(lamp.direction)
    u.uLampColor.value.copy(lamp.color).multiplyScalar(lamp.intensity * volumeLook.beam)
    u.uLampCone.value.set(Math.cos(lamp.angle), Math.cos(lamp.angle * (1 - lamp.penumbra)))
    u.uLampRange.value = lamp.distance
    u.uLampDecay.value = lamp.decay

    u.uFire.value = sim.empty ? 0 : 1
    u.uDye.value = sim.dyeTexture
    u.uFireGain.value = volumeLook.fire
    u.uFirePower.value = volumeLook.firePower
    u.uErode.value = volumeLook.erode
    u.uFlameExt.value = volumeLook.flameDensity
    u.uSmokeExt.value = volumeLook.smoke
    const flicker = 0.85 + 0.15 * Math.sin(time * 11) * Math.sin(time * 4.3)
    u.uFlow.value.copy(flow)
    u.uFirePos.value.copy(firePos).setY(firePos.y + 1.3)
    u.uFireLight.value = burning ? 12 * volumeLook.fireGlow * burst * flicker : 0
  }, 0.5)

  return volume?.pass ?? null
}
