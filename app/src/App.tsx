import { Canvas } from '@react-three/fiber'
import { AdaptiveDpr } from '@react-three/drei'
import { Leva } from 'leva'
import { useLenis } from './hooks/useLenis'
import { quality } from './lib/quality'
import { Experience } from './scene/Experience'
import { isDebug } from './store'
import { Hud } from './ui/Hud'
import { Loader } from './ui/Loader'
import { Overlay } from './ui/Overlay'

export default function App() {
  useLenis()

  return (
    <>
      <div className="stage" aria-hidden="true">
        {/* Sin antialias ni curva de tono en el canvas: los pone el postproceso (scene/Effects.tsx). */}
        <Canvas
          shadows
          dpr={quality.dpr}
          camera={{ fov: 40, near: 0.5, far: 3200, position: [10, 70, 175] }}
          gl={{ antialias: false, powerPreference: 'high-performance' }}
        >
          <Experience />
          <AdaptiveDpr pixelated />
        </Canvas>
      </div>
      <Hud />
      <Overlay />
      <Loader />
      <Leva hidden={!isDebug} collapsed />
    </>
  )
}
