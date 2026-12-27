import Lenis from 'lenis'
import { useEffect } from 'react'
import { scroll } from '../store'

/**
 * Scroll suave con Lenis. Mantiene el scroll nativo del navegador (accesible,
 * funciona con teclado y en móvil) y escribe el progreso 0 → 1 en el store.
 */
export function useLenis() {
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const lenis = new Lenis({ lerp: reduced ? 1 : 0.09, smoothWheel: !reduced })
    const onScroll = (l: Lenis) => {
      scroll.progress = l.progress
    }
    lenis.on('scroll', onScroll)
    // Al recargar, el navegador ya ha podido devolver la página a su sitio.
    scroll.progress = lenis.progress || 0

    const events = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const
    const settle = () => {
      scroll.settled = true
      for (const e of events) window.removeEventListener(e, settle)
    }
    for (const e of events) window.addEventListener(e, settle, { passive: true })

    let id = 0
    const raf = (time: number) => {
      lenis.raf(time)
      id = requestAnimationFrame(raf)
    }
    id = requestAnimationFrame(raf)

    return () => {
      cancelAnimationFrame(id)
      for (const e of events) window.removeEventListener(e, settle)
      lenis.destroy()
    }
  }, [])
}
