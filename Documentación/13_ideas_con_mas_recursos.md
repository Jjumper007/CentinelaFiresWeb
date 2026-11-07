# 13 · Ideas con más recursos

**En una frase:** lo que mejoraría el motor pero hoy no cabe por coste (cálculo, servidores o cupo de datos), con qué aportaría, cuánto cuesta y por qué se dejó, para retomarlo cuando haya más financiación y servidores.

Las ideas de aquí no se descartaron porque no funcionen, sino **solo por su coste**. Cada idea que se descarta por cara se apunta en este documento, con su fecha y su fuente (norma del proyecto desde el 25/10/2026).

## 1. Cálculo

### 1.1 Atmósfera y fuego acoplados por completo (25/10/2026)

- **Qué es:** un modelo atmosférico de alta resolución que se resuelve junto con el fuego. El fuego calienta el aire, el aire crea su propio viento (columna, pirocúmulo, descendencias) y ese viento mueve el fuego. Ejemplos:
  - WRF-SFIRE (EE. UU.);
  - Meso-NH con ForeFire (Universidad de Córcega y CNRS; ForeFire es de código abierto, GPL v3, y ya se ha simulado Pedrógão Grande 2017 con él);
  - FIRETEC (Los Álamos).
- **Qué aportaría:** las carreras extremas que el motor no reproduce, el fallo «tipo B» de la validación (llegar tarde o nunca en las carreras extremas; documento 09 §7.1). En Navalacruz 2021 el fuego corrió 9–12 km de noche con el viento ambiente en calma, y llegó unas 3,7 veces más rápido que el motor. En los incendios ibéricos de 2021 con columna convectiva, el fuego real fue de media 3,3 veces más rápido que lo que da Rothermel, y hasta 34 veces con pirocumulonimbo (Castellnou y otros, 2022).
- **Coste:** horas por incendio en un ordenador de alto rendimiento, frente a la mediana de 28 s por simulación de Centinela (v25, 8 núcleos, 6 escenarios; documento 09 §8).
- **Por qué se dejó:** no cabe en una simulación al momento ni en el banco de cientos de incendios. La vía barata, el potencial pirogénico (el aire que aspira el frente), se probó el 26/10/2026 en 13 incendios y frena el fuego en lugar de acelerar las carreras: está implementado y apagado (documento 05 §6). Lo que falta es la aceleración por la columna, que pide este modelo completo.
- **Uso posible con más recursos:**
  - simular de referencia los 3–5 incendios extremos del banco (Pedrógão, Navalacruz, Culebra), para calibrar y comprobar las piezas baratas;
  - con servidores grandes, lanzarlo solo cuando el número convectivo de Byram indique que manda la columna.

### 1.2 Viento tridimensional rápido con el penacho del fuego (25/10/2026)

- **Qué es:** cambiar el viento sobre el relieve (hoy WindNinja) por un calculador tridimensional rápido que incluya el penacho del incendio, como QUIC-Fire (Los Álamos) o QES-Fire (Universidad de Utah). QES-Fire dio menos del 10 % de error en la velocidad de propagación en el ensayo de campo FireFlux II.
- **Qué aportaría:** el aire que aspira el fuego y la forma real del frente (más estrecho y en punta), con el relieve y la columna a la vez.
- **Coste:** minutos por incendio con tarjeta gráfica, y rehacer la parte del viento del motor.
- **Por qué se dejó:** sin servidores con tarjeta gráfica y con el trabajo de sustituir WindNinja. Se probó antes la vía barata, el potencial pirogénico, que encaja en el motor casi sin coste, pero frena el fuego y quedó apagado (documento 05 §6); el penacho tridimensional sigue siendo una opción con más recursos.

## 2. Datos y cupo

### 2.1 Rejilla de viento en las zonas nuevas del banco (24/10/2026)

- **Qué es:** el viento de los modelos meteorológicos en una rejilla de varios puntos alrededor del incendio en vez de un solo punto, como en Extremadura.
- **Por qué se dejó:** cada punto es una llamada a Open-Meteo y el cupo gratuito es de 10.000 al día. En Extremadura apenas cambió la coincidencia (0,364 con rejilla, 0,367 sin ella).
- **Con más recursos:** un plan de pago de Open-Meteo o un servidor propio de datos meteorológicos.

## 3. Potencia de cálculo, tiempo y mejora (26/10/2026)

Qué permite cada nivel de potencia, cuánto tarda y cuánto se puede esperar que mejore el fuego libre de las primeras 24 h. Hay tres tipos de cifra, y cada una lo dice:
- **medido:** sale del banco;
- **techo medido:** lo máximo que se podría ganar si la idea arreglara todo el error que ataca. Sale del banco y no es una previsión;
- **estimación:** juicio propio, sin medir.

### 3.1 Calibración de pesos según la potencia (el primer uso de más potencia)

Tiempo de la calibración completa (`tests/ascuas/calibra/ejecuta.sh todo`): barrido de 41 evaluaciones y cuatro ajustes (prueba en Portugal, prueba en España, prueba por años y el final), de 120 evaluaciones típicas y 250 como máximo cada uno.

**Base medida (26/10/2026):** el banco rápido en 11 incendios repartidos por tamaño, con un proceso.
- **Coste por incendio:** de 0,04 a 37 s con un escenario.
- **Coste de una evaluación de los 158:** unos 1.900 s de CPU con un escenario y unos 10.200 s con todos los escenarios de cada incendio (estimación a partir de la muestra).
- **Lo que tarda el incendio más lento** marca el mínimo de una evaluación, por muchos núcleos que haya: 37 s con un escenario y unos 5 min con todos.
- **Captura de los 158 incendios:** unos 31 GB.

**Medido el 27/10/2026** (primera noche de la calibración, v27, los 158 incendios):
- Una evaluación tarda 345 s (5,8 min) con 10 procesos, unos 3.450 s de CPU: 1,8 veces la estimación.
- La captura ocupa 39 GB y tarda 16 min.
- La tabla de abajo ya lleva ese factor en las tres primeras filas.
- En `ajuste_zona`, Powell no paró antes de la evaluación 135, así que se cuenta con acercarse al máximo de 250 por ajuste.

| Potencia | Una evaluación (158 incendios) | Calibración con un escenario | Con todos los escenarios | Qué más permite |
|---|---|---|---|---|
| Servidor actual: 8 núcleos, 15 GB (6 procesos por memoria) | 9,6 min | 50–105 h | 11–24 días | Nada más: la calibración ya ocupa varias semanas de noches |
| Este equipo: 16 núcleos, 26 GB (10 procesos) | **5,8 min (medido)** | **35–65 h** | 7–15 días | Una calibración por tanda de noches (de 4 a 9 noches de 7 h) |
| 64 núcleos | 1,3 min | 9–16 h | 2–4 días | Validación cruzada completa (5 grupos de incendios) en una noche; recalibrar con cada versión nueva de la física |
| 256 núcleos | 0,7 min (el incendio más lento manda) | 2–3 h | 13–23 h | Calibrar con todos los escenarios; probar varios juegos de pesos (por región, por tipo de combustible) |

Los tiempos de los servidores de 64 y 256 núcleos son estimaciones: suponen el mismo rendimiento por núcleo que este equipo y que los cuatro ajustes van a la vez.

### 3.2 Qué mejora cada idea y cuánto cálculo pide

| Idea | Coste de cálculo | Qué ataca | Mejora |
|---|---|---|---|
| Pasar de un escenario a todos (ya en el motor) | Unas 5 veces más por simulación | Incertidumbre de la meteorología | **Medido** en 158 incendios: llegada +0,8 [−0,6, +2,2], extensión +2,3 [+1,4, +3,2] |
| Calibración de pesos con un escenario (`p1`) | 170–340 núcleo·hora, una sola vez; en operación, nada | Sesgos sistemáticos de viento, humedad, velocidad por combustible, elipse y pendiente | **Por medir.** **Techo medido:** en los focos de camino libre la v27 de un escenario ya acierta el 90,6 % por incendio (158 incendios, `docs/calibracion_pesos.md`), así que quedan unos 9 puntos. **Estimación:** de +1 a +4 puntos de llegada en los incendios de prueba; fuera de la muestra, los últimos cambios de la física movieron la llegada entre 0 y +4 puntos (documento 09 §7.1) |
| Calibración con todos los escenarios | Unos 900 núcleo·hora, una vez | Lo mismo, con el conjunto de escenarios que corre en operación | **Estimación:** de 0 a +1 punto sobre la calibración con un escenario (todos los escenarios frente a uno solo ya dan menos de un punto de llegada) |
| Potencial pirogénico (viento que aspira el propio fuego) | Segundos por incendio | Carreras con la columna mandando | **Probado: empeora.** En 13 incendios, con un escenario, retrasó las llegadas en lugar de acelerar las carreras; queda apagado (documento 05 §6). El hueco que quería cubrir (v26, 6 escenarios, 158 incendios): los retrasos y los «nunca» costaban unos 10 puntos de llegada por incendio, y a más de 10 km se acertaba el 11 % de los focos (253 focos, 15 incendios); las pavesas de la v27 cerraron buena parte |
| Viento tridimensional con el penacho (QUIC-Fire, QES-Fire) | Minutos por incendio con tarjeta gráfica | Lo mismo, con la forma del frente | **Techo medido:** el mismo que el anterior; **estimación** de cuánto se alcanza: sin dato |
| Atmósfera y fuego acoplados (WRF-SFIRE, Meso-NH con ForeFire) | Del orden de 100 a 10.000 núcleo·hora por incendio (cientos de núcleos durante horas; orden de magnitud, sin medir aquí) | Carreras extremas, pirocúmulos | **Techo medido:** el mismo; en la literatura, durante la convección el fuego fue de media 3,3 veces más rápido que lo modelado (Castellnou y otros 2022); en el banco, los tardíos van unas 3,7 veces más rápido que el motor |
| Rejilla de viento en la zona oeste | Unas 100.000 llamadas a Open-Meteo (cupo, no cálculo) | Viento alrededor del incendio | **Medido** en Extremadura: sin efecto (coincidencia 0,364 con rejilla y 0,367 sin ella) |

- **Lo que dice:** con la potencia de hoy cabe la calibración con un escenario. A partir de unos 64 núcleos cabe todo lo que se calibra. La física que falta en las carreras extremas (los unos 10 puntos que la v26 perdía llegando tarde, en parte recuperados por las pavesas de la v27) es lo único que pide de verdad un ordenador de alto rendimiento.
- **Los adelantos del segundo día** (unos 13 puntos con la v26) no se arreglan con cálculo: son caminos frenados por los medios, y piden datos de llegada de los medios (documento 10 §4.2).
