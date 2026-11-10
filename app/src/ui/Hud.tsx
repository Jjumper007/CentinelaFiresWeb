import { useEffect, useRef } from 'react'
import { FIRE_MAX_HOURS, fireHours, opening } from '../lib/timeline'
import { scroll } from '../store'

/**
 * Indicadores fijos: el reloj de la simulación (el scroll ES el tiempo) y la
 * barra de progreso. Se actualizan por rAF directamente sobre el DOM.
 */
export function Hud() {
  const clock = useRef<HTMLSpanElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let id = 0
    const tick = () => {
      const h = Math.min(FIRE_MAX_HOURS, Math.max(0, fireHours(scroll.smooth)))
      const hh = Math.floor(h)
      const mm = Math.floor((h - hh) * 60)
      if (clock.current) clock.current.textContent = `T+${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
      if (bar.current) bar.current.style.transform = `scaleX(${scroll.smooth})`
      // Sin datos no hay interfaz: el HUD aparece cuando la tableta enciende el mundo.
      if (root.current) root.current.style.opacity = String(opening.hud)
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [])

  return (
    <div ref={root} className="hud" style={{ opacity: 0 }} aria-hidden="true">
      <div className="hud__corner hud__corner--tl">
        <span className="hud__brand">CENTINELA</span>
        <span className="hud__meta">39.8206° N · 6.3648° O</span>
      </div>
      <div className="hud__corner hud__corner--tr">
        <span className="hud__meta">TIEMPO SIMULADO</span>
        <span ref={clock} className="hud__clock">
          T+00:00
        </span>
        <span className="hud__meta">6 escenarios · rejilla 30 m</span>
      </div>
      <div className="hud__progress">
        <div ref={bar} className="hud__bar" />
      </div>
    </div>
  )
}
