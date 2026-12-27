import { useProgress } from '@react-three/drei'
import { useEffect, useState } from 'react'

/**
 * Cubre la escena mientras llegan los primeros archivos (bombero, suelo a baja
 * resolución y vegetación). Las texturas grandes siguen cargando después, con
 * la apertura ya en pantalla.
 */
export function Loader() {
  const { active, progress } = useProgress()
  const [done, setDone] = useState(false)

  useEffect(() => {
    if (active || progress < 100) return
    const id = window.setTimeout(() => setDone(true), 350)
    return () => window.clearTimeout(id)
  }, [active, progress])

  return (
    <div className={`loader${done ? ' is-done' : ''}`} aria-hidden={done}>
      <p className="loader__name">Centinela</p>
      <div className="loader__track" role="progressbar" aria-label="Cargando" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}>
        <div className="loader__bar" style={{ transform: `scaleX(${progress / 100})` }} />
      </div>
    </div>
  )
}
