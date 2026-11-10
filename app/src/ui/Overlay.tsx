import { useEffect, useRef } from 'react'

/**
 * Capa de texto en el DOM, encima del canvas. Cada bloque ocupa una "pantalla"
 * de scroll y aparece cuando entra en vista. El texto es real (seleccionable,
 * indexable, accesible); la escena 3D es la ilustración.
 *
 * Las cifras salen de Documentación/11_preguntas_previsibles.md (motor v28).
 * Hay que confirmarlas con el equipo antes de publicar.
 */
const CHAPTERS: { id: string; align: 'left' | 'right' | 'center'; kicker?: string; title?: string; body?: string }[] = [
  // Acto I · A ciegas
  { id: 'ciegas', align: 'left', title: 'De noche, entre el humo, el fuego no se ve.' },
  { id: 'viento', align: 'left', title: 'Un cambio de viento. Diez segundos.' },
  { id: 'llamarada', align: 'center' },
  { id: 'negro', align: 'center', title: 'Así se trabaja hoy: a ciegas.' },
  // Acto II · Con la tableta
  { id: 'otra-vez', align: 'center' },
  { id: 'ahora', align: 'right', title: 'Ahora sí lo ve.' },
  { id: 'donde', align: 'right', title: 'Dónde está. Hacia dónde va. Cuándo llega.' },
  // Acto III · Lo que hay detrás de la pantalla
  {
    id: 'intro',
    align: 'center',
    title: 'Centinela',
    body: 'Cada verano, el monte arde. Esta vez lo vimos venir.',
  },
  {
    id: 'foco',
    align: 'right',
    kicker: '01 · Detectar',
    title: 'Un píxel caliente a 800 km de altura.',
    body: 'VIIRS, MODIS y Meteosat, que mira la península cada 10 minutos. Y los vecinos: una foto, una posición, un rumbo. Con varios avisos, el sistema triangula el fuego.',
  },
  {
    id: 'elipse',
    align: 'left',
    kicker: '02 · Predecir',
    title: 'El fuego no avanza en círculo.',
    body: 'Avanza en elipse, empujado por el viento y la pendiente. Lo calculamos celda a celda, cada 30 metros, con la física de Rothermel.',
  },
  {
    id: 'escenarios',
    align: 'right',
    kicker: '02 · Predecir',
    title: 'Seis futuros posibles.',
    body: 'Cinco modelos meteorológicos y uno de rachas. Donde coinciden, la probabilidad. En cian, lo que viene en las próximas 3 horas.',
  },
  {
    id: 'acierto',
    align: 'left',
    kicker: 'Validado con 158 incendios reales',
    title: '86 %',
    body: 'de los frentes que nadie podía parar, con la hora de llegada acertada a ±3 h.',
  },
  {
    id: 'comunicar',
    align: 'right',
    kicker: '03 · Comunicar',
    title: 'A la central, al mando y a quien vive allí.',
    body: 'Consola regional. Tableta del mando, que funciona sin cobertura. App de vecinos, que avisa a quien está en peligro.',
  },
  {
    id: 'cierre',
    align: 'right',
    title: 'Ver antes. Llegar antes.',
    body: 'Física validada, no una caja negra.',
  },
]

export function Overlay() {
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const els = root.current?.querySelectorAll('.chapter__inner') ?? []
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.target.classList.toggle('is-visible', e.isIntersecting)),
      // Banda central de la ventana: nunca coinciden dos textos.
      { rootMargin: '-28% 0px -28% 0px' },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])

  return (
    <main ref={root} className="overlay">
      {CHAPTERS.map((c) => (
        <section key={c.id} id={c.id} className={`chapter chapter--${c.align}`}>
          <div className="chapter__inner">
            {c.kicker && <p className="chapter__kicker">{c.kicker}</p>}
            {c.id === 'intro' && <h1 className="chapter__title chapter__title--hero">{c.title}</h1>}
            {c.id !== 'intro' && c.title && <h2 className="chapter__title">{c.title}</h2>}
            {c.body && <p className="chapter__body">{c.body}</p>}
            {c.id === 'ciegas' && <p className="chapter__hint">Desliza</p>}
          </div>
        </section>
      ))}
    </main>
  )
}
