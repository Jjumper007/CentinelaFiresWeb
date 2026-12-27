import { useFBO, useGLTF, useTexture } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { textures } from '../lib/quality'
import { FF_FORWARD, FF_POS, FF_YAW } from '../lib/shot'
import { BURST_FRAMES, apertura, opening } from '../lib/timeline'
import { ramp } from '../store'
import { atmosphereLights } from './Atmosphere'
import { air } from './air'
import { AIR_LAYER } from './BlindAir'
import { fireUniforms } from './fireMaterial'
import { gust } from './gust'
import { blindVolume } from './volume/state'

const MODEL = `${import.meta.env.BASE_URL}models/apertura.glb`
const FPS = 30

/** Capa que solo ve la cámara del mapa de la tableta (p. ej. «estás aquí»). */
const MAP_LAYER = 2
const MAP_BACKGROUND = new THREE.Color('#0b0d10')
/** Fuera de este tramo no se ve la pantalla de cerca: no se renderiza el mapa. */
const MAP_FROM_S = 4.6
const MAP_TO_S = 7.2

/** Acabado físico de cada material del GLB (por su nombre en Blender). `fabric`: fuerza de la trama de tela. */
const LOOK: Record<string, { roughness: number; metalness?: number; color?: string; env?: number; fabric?: number }> = {
  M_Chaqueton: { roughness: 0.88, fabric: 0.7 },
  M_Pantalon: { roughness: 0.9, fabric: 0.7 },
  M_Equipo: { roughness: 0.68, color: '#1d1c1a', fabric: 0.35 },
  M_Casco: { roughness: 0.3, color: '#e6dfcd', env: 1 },
  M_Piel: { roughness: 0.6 },
  M_Reflectante: { roughness: 0.34, metalness: 0.55, color: '#d6d6ca', env: 1 },
  M_Lente: { roughness: 0.08, metalness: 0.2, color: '#20252a', env: 1.4 },
  M_Tablet: { roughness: 0.45, color: '#151515' },
}

function makeFlameMaterial() {
  const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false, toneMapped: false })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = fireUniforms.uTime
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vH;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = position.y;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying float vH;')
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        float flick = 0.86 + 0.14 * sin(uTime * 23.0 + vH * 9.0) * sin(uTime * 13.7 - vH * 5.0);
        diffuseColor.rgb = mix(vec3(3.4, 1.15, 0.12), vec3(2.3, 0.3, 0.015), smoothstep(0.0, 0.85, vH)) * flick;`,
      )
  }
  return mat
}

/**
 * Cono del frontal: un haz tenue en el humo. Vértice en el origen, abre hacia +z.
 * Solo en el nivel bajo: en ordenador el haz sale del humo volumétrico (scene/volume).
 */
function makeBeam() {
  const length = 9
  const g = new THREE.ConeGeometry(2.9, length, 20, 1, true)
  g.translate(0, -length / 2, 0)
  g.rotateX(-Math.PI / 2)
  const material = new THREE.ShaderMaterial({
    uniforms: { uAmount: { value: 1 } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying float vAlong;
      varying float vFacing;
      void main() {
        vAlong = uv.y;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vFacing = abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uAmount;
      varying float vAlong;
      varying float vFacing;
      void main() {
        // pow() de un negativo da NaN, y al interpolar el borde del cono puede quedar
        // en -0,0000001. Un solo píxel NaN basta para que el bloom ennegrezca el cuadro.
        float a = pow(max(vAlong, 0.0), 1.7) * pow(max(vFacing, 0.0), 2.2) * 0.2 * uAmount;
        gl_FragColor = vec4(vec3(0.95, 0.97, 1.0) * a, a);
      }
    `,
  })
  return new THREE.Mesh(g, material)
}

/** Marca «estás aquí»: solo existe para la cámara del mapa. */
function YouAreHere() {
  const ref = useRef<THREE.Group>(null)
  useLayoutEffect(() => {
    ref.current?.traverse((o) => o.layers.set(MAP_LAYER))
  }, [])
  return (
    <group ref={ref} position={[0, 2.5, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <mesh>
        <ringGeometry args={[2.4, 3.4, 32]} />
        <meshBasicMaterial color={[2.2, 2.2, 2.2]} toneMapped={false} />
      </mesh>
      <mesh>
        <circleGeometry args={[1.2, 24]} />
        <meshBasicMaterial color={[0.5, 2.4, 3.2]} toneMapped={false} />
      </mesh>
    </group>
  )
}

/**
 * El bombero de Blender con sus dos animaciones (`ciegas` y `tablet`), que el
 * scroll recorre fotograma a fotograma. La misma animación mueve la cámara.
 */
export function Firefighter() {
  const { scene, animations } = useGLTF(MODEL, false)
  const three = useThree((s) => s.scene)
  const gl = useThree((s) => s.gl)
  const flameLight = useRef<THREE.PointLight>(null)
  const fbo = useFBO(1024, 683, { samples: 4 })
  const fabric = useTexture(textures.file('fabric_normal_hi.webp'))

  const parts = useMemo(() => {
    // Trama de tela: las UV del bombero dan una vuelta cada 25 cm; la tela, cada 4.
    fabric.wrapS = fabric.wrapT = THREE.RepeatWrapping
    fabric.repeat.set(6, 6)
    fabric.needsUpdate = true

    const mixer = new THREE.AnimationMixer(scene)
    const actions = new Map(
      animations.map((clip) => {
        const action = mixer.clipAction(clip)
        action.play()
        action.paused = true
        return [clip.name, action] as const
      }),
    )

    const flames: THREE.Mesh[] = []
    let screen: THREE.Mesh | null = null
    const screenMaterial = new THREE.MeshBasicMaterial({ map: fbo.texture, color: 0x000000, toneMapped: false })

    scene.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      const material = mesh.material as THREE.MeshStandardMaterial
      // La malla con skin se deforma lejos de su caja de reposo.
      if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) mesh.frustumCulled = false
      if (material.name === 'M_Flame') {
        mesh.material = makeFlameMaterial()
        flames.push(mesh)
      } else if (material.name === 'M_Screen') {
        // Un render target tiene el origen abajo; las UV de glTF, arriba.
        const uv = mesh.geometry.attributes.uv as THREE.BufferAttribute
        for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i))
        mesh.material = screenMaterial
        screen = mesh
      } else {
        mesh.castShadow = true
        mesh.receiveShadow = true
        material.flatShading = false
        material.envMapIntensity = 0.6
        const look = LOOK[material.name]
        if (look) {
          material.roughness = look.roughness
          material.metalness = look.metalness ?? 0
          if (look.color) material.color.set(look.color)
          if (look.env) material.envMapIntensity = look.env
          if (look.fabric) {
            material.normalMap = fabric
            material.normalScale.setScalar(look.fabric)
          }
        }
        material.needsUpdate = true
      }
    })

    const headlamp = scene.getObjectByName('Headlamp')!
    const headlampTarget = scene.getObjectByName('Headlamp_Target')!
    // React puede repetir este cálculo sobre el mismo GLB: una sola luz por frontal.
    const spot =
      headlamp.children.find((c): c is THREE.SpotLight => (c as THREE.SpotLight).isSpotLight) ??
      new THREE.SpotLight('#dfe7f2', 0, 22, 0.36, 0.6, 1.4)
    headlamp.add(spot)
    spot.target = headlampTarget

    const beam = makeBeam()
    beam.layers.set(AIR_LAYER) // El mapa no ve el haz
    beam.frustumCulled = false

    return {
      mixer,
      actions,
      flames,
      screen: screen as THREE.Mesh | null,
      screenMaterial,
      spot,
      beam,
      headlamp,
      headlampTarget,
      flameRig: scene.getObjectByName('Flame_Rig')!,
    }
  }, [scene, animations, fbo, fabric])

  const mapCam = useMemo(() => {
    const w = 130
    const h = w / (1024 / 683)
    const cam = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 1, 800)
    // Centrado un poco por delante del bombero: él queda en el tercio inferior.
    const c = FF_POS.clone().addScaledVector(FF_FORWARD, 32)
    cam.position.set(c.x, 400, c.z)
    cam.up.copy(FF_FORWARD) // rumbo arriba
    cam.lookAt(c.x, 0, c.z)
    cam.layers.enable(MAP_LAYER)
    return cam
  }, [])

  useLayoutEffect(() => {
    apertura.camera = scene.getObjectByName('Cam_Apertura') ?? null
    apertura.screen = parts.screen
    apertura.flame = parts.flameRig
    return () => {
      apertura.camera = null
      apertura.screen = null
      apertura.flame = null
    }
  }, [scene, parts])

  // Antes de la cámara: CameraRig lee en este mismo fotograma la pose de Cam_Apertura.
  useFrame(() => {
    for (const [name, action] of parts.actions) {
      const active = name === opening.clip
      action.enabled = active
      if (active) action.time = Math.min(action.getClip().duration, opening.frame / FPS)
    }
    parts.mixer.update(0)
  }, -2)

  const mapTick = useRef(0)
  const headWorld = useMemo(() => new THREE.Vector3(), [])
  const targetWorld = useMemo(() => new THREE.Vector3(), [])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    const { blind, clip, frame, screen, s } = opening
    const flicker = 0.85 + 0.15 * Math.sin(t * 11) * Math.sin(t * 4.3)

    // Llamarada: solo existe en su tramo de `ciegas`.
    const flameOn = clip === 'ciegas' && frame >= BURST_FRAMES[0]
    // La llama modelada en Blender solo marca el sitio y el ritmo: las llamas
    // que se ven son las de scene/Fire.tsx.
    for (const m of parts.flames) m.visible = false
    if (flameLight.current) {
      // La luz viaja con la cortina de fuego y le da de frente y desde algo más
      // arriba: así, visto desde atrás, le marca el casco y los hombros. No se le
      // acerca del todo: a un palmo, una luz puntual lo quemaría a blanco.
      const reach = Math.max(gust.ahead, 1.2)
      flameLight.current.position.set(FF_POS.x - gust.dir.x * reach, FF_POS.y + 2.7, FF_POS.z - gust.dir.y * reach)
      flameLight.current.intensity = flameOn ? (10 + 22 * gust.amount) * ramp(frame, BURST_FRAMES[0], BURST_FRAMES[0] + 10) * flicker : 0
    }

    // Frontal: la única luz de quien trabaja a ciegas.
    parts.headlamp.getWorldPosition(headWorld)
    parts.headlampTarget.getWorldPosition(targetWorld)
    // Al agachar la cabeza el suelo queda a dos metros: el haz se atenúa para no quemarlo.
    const lookingDown = (headWorld.y - targetWorld.y) / headWorld.distanceTo(targetWorld)
    parts.spot.intensity = 45 * blind * blind * (1 - 0.88 * ramp(lookingDown, 0.25, 0.7))
    // El humo volumétrico dibuja el haz con estos datos (sin la atenuación de
    // mirar al suelo: en el aire no hay nada que quemar).
    const { lamp } = blindVolume
    lamp.position.copy(headWorld)
    lamp.direction.subVectors(targetWorld, headWorld).normalize()
    lamp.color.copy(parts.spot.color)
    lamp.intensity = 45 * blind * blind
    lamp.angle = parts.spot.angle
    lamp.penumbra = parts.spot.penumbra
    lamp.distance = parts.spot.distance
    lamp.decay = parts.spot.decay
    parts.beam.visible = blind > 0.01 && !blindVolume.on
    ;(parts.beam.material as THREE.ShaderMaterial).uniforms.uAmount.value = blind
    parts.beam.position.copy(headWorld)
    parts.beam.lookAt(targetWorld)

    parts.screenMaterial.color.setScalar(0.85 * screen)
    if (s < MAP_FROM_S || s > MAP_TO_S || !parts.screen) return
    // El mapa cambia despacio: basta con redibujarlo uno de cada tres fotogramas.
    if (mapTick.current++ % 3 !== 0) return

    // El mapa se ve con la luz del día aunque la escena siga a oscuras.
    const { sun, hemi } = atmosphereLights
    const sunI = sun?.intensity ?? 0
    const hemiI = hemi?.intensity ?? 0
    const spotI = parts.spot.intensity
    const fog = three.fog as THREE.Fog | null
    const fogRange = fog ? [fog.near, fog.far] : null
    const haze = air.uHaze.value.x
    const env = three.environmentIntensity
    const background = three.background
    const shadows = gl.shadowMap.autoUpdate
    if (sun) sun.intensity = 2.6
    if (hemi) hemi.intensity = 0.8
    parts.spot.intensity = 0
    // La niebla se aleja en vez de quitarse: quitarla obligaría a recompilar todos los shaders.
    if (fog) fog.near = fog.far = 1e6
    air.uHaze.value.x = 0
    three.environmentIntensity = 0.3
    three.background = MAP_BACKGROUND
    gl.shadowMap.autoUpdate = false
    parts.screen.visible = false // evita leer la textura mientras se escribe

    gl.setRenderTarget(fbo)
    gl.clear()
    gl.render(three, mapCam)
    gl.setRenderTarget(null)

    parts.screen.visible = true
    gl.shadowMap.autoUpdate = shadows
    three.background = background
    three.environmentIntensity = env
    air.uHaze.value.x = haze
    if (fog && fogRange) [fog.near, fog.far] = fogRange
    parts.spot.intensity = spotI
    if (sun) sun.intensity = sunI
    if (hemi) hemi.intensity = hemiI
  })

  return (
    <>
      <group position={FF_POS} rotation={[0, FF_YAW, 0]}>
        <primitive object={scene} />
        <YouAreHere />
      </group>
      {/* La luz de las llamas va en coordenadas del mundo: sigue a la cortina de fuego (scene/gust.ts). */}
      <pointLight ref={flameLight} color="#ff4a18" intensity={0} distance={18} decay={2} />
      <primitive object={parts.beam} />
    </>
  )
}

useGLTF.preload(MODEL, false)
