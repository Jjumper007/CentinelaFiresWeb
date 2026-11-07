import { Canvas } from '@react-three/fiber'
import { AdaptiveDpr, Preload } from '@react-three/drei'
import { Leva } from 'leva'
import { Suspense } from 'react'
import * as THREE from 'three'
import { useLenis } from './hooks/useLenis'
import { Experience } from './scene/Experience'
import { isDebug } from './store'
import { Hud } from './ui/Hud'
import { Overlay } from './ui/Overlay'

export default function App() {
  useLenis()

  return (
    <>
      <div className="stage" aria-hidden="true">
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ fov: 40, near: 0.5, far: 1200, position: [10, 70, 175] }}
          gl={{ antialias: false, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping }}
        >
          <Suspense fallback={null}>
            <Experience />
            <Preload all />
          </Suspense>
          <AdaptiveDpr pixelated />
        </Canvas>
      </div>
      <Hud />
      <Overlay />
      <Leva hidden={!isDebug} collapsed />
    </>
  )
}
