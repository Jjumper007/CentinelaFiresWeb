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

    let id = 0
    const raf = (time: number) => {
      lenis.raf(time)
      id = requestAnimationFrame(raf)
    }
    id = requestAnimationFrame(raf)

    return () => {
      cancelAnimationFrame(id)
      lenis.destroy()
    }
  }, [])
}
