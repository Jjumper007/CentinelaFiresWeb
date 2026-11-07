# 11 · Preguntas previsibles en una evaluación técnica o de financiación

**En una frase:** respuestas cortas y con cifra a lo que suelen preguntar, con el documento donde está el detalle.

## Las cifras clave

| Qué | Cifra | Detalle |
|---|---|---|
| Acierto en frentes que nadie podía parar (llegada a ±3 h, primeras 24 h, v28, 6 escenarios, cada incendio pesa igual) | **86 %** en los frentes con camino libre (117 incendios; intervalo del 90 %: 81–91 %; la v27, 92 %); **77 %** con todos los frentes libres (158 incendios de Extremadura, oeste de España y Portugal; 72–82 %; la v27, 78 %) | 09 §6.9, 10 §1.1 |
| Coincidencia de la extensión del fuego libre (primeras 24 h, v28) | **0,783** en los 158 incendios (la v27, 0,846). Solo se mide a menos de 1 km de los frentes libres, el 3 % de lo que quema la v27: premia llegar a más y no ve lo quemado de más, así que las ventajas en extensión de esta tabla van con un fuego mayor | 09 §7.2, §9 |
| La versión actual (v28, estrategia regresiva) frente a la anterior (v27), 158 incendios | Lo quemado en 24 h, de **×11,3 a ×4,5** el perímetro final de EFFIS. Llegada −1,6 [−4,0, +0,8]; camino libre **−5,8** [−8,9, −2,8]; extensión −6,5. En los 93 incendios nuevos, llegada +1,6. La v27 había mejorado a la v26 con camino libre +4,2 [+1,8, +7,1] | 09 §6.8, §6.9 y §7.2 |
| La v26 sobre la v25 y la v20 (158 incendios, 6 escenarios) | Frente a la v25: extensión **+7,8**, llegada +2,5 [−0,5, +5,5]. Frente a la v20, la del servidor: llegada **+7,6** [+2,9, +12,2], extensión **+16,1** | 09 §7.1 |
| Orden de llegada (AUC: probabilidad de que una celda quemada tenga una llegada simulada anterior a la de una no quemada; 0,5 es azar) | 0,84–0,85 (v25) | 09 §6.2 |
| Frente a la física de referencia de EE. UU., mismas entradas (v27, un escenario, 158 incendios; con la v28 falta repetirlo) | Ventaja sobre FARSITE corregido: llegada +6,5 [+2,2, +10,9]; extensión +9,5 [+7,0, +12,1]. En los 93 nuevos, empate en llegada (+2,4 [−3,1, +7,9]) y +9,2 en extensión. Con la v26 eran +4,0 y +6,0 | 09 §7.2 |
| Tiempo por simulación (v25, 8 núcleos, 6 escenarios) | Mediana de 28 s; máximo de 4 min 14 s | 09 §8 |
| Resolución | Celdas de 30 m, horas | 02 |
| Banco de validación | 624 incendios reales simulados (82 de Extremadura, 335 de la zona oeste y 207 de la ampliación del 25/10), 2016–2026; 158 con fuego libre en sus primeras 24 h, que son los que dan el veredicto | 09 §2 |
| Punto débil medido | Con la v28, la primera noche: entre las 6 y las 12 h desde el inicio y de noche, acierta el 36 % de los focos libres, frente al 61 % de la v27, y casi la mitad se quedan sin llegar (158 incendios). Antes, con la v27: del segundo día en adelante llega antes de tiempo, probablemente porque en la realidad los bomberos frenan los flancos. De noche y con camino libre, el 85 % frente al 91 % del total (v27); lo que falla son sobre todo los frentes con la columna mandando | 10 |
| Tamaño del fuego libre | Mayor que el real. Al final de las pasadas de 24 h (158 incendios; mediana de 27 h), la v27 quema ×17,7 el perímetro final de EFFIS; la v20, ×3,0. Solo en las primeras 24 h, ×11,3, y el 83 % de lo que quema cae fuera del perímetro real. La extinción explica de 1,4 a 4 veces a escala regional. El resto es del motor, sobre todo de la elipse de la v26 y de las pavesas. Desde el 31/10 se busca bajarlo hacia ×4 tocando lo que ya existe. Cada palanca sola: la elipse ×2 lo deja en ×7,3 y K = 0,02 en las pavesas, en ×8,8. La v28 (estrategia regresiva, adoptada el 31/10) junta la elipse ×2, el matorral hacia la cabeza, sin viento efectivo y las pavesas con la intensidad que llega y solo con viento. Da ×4,5 en 24 h y ×17,1 a todo el horizonte en los 82 de Extremadura, como FARSITE (×16,2), perdiendo 5,8 puntos de camino libre | 09 §6.7, §6.8 y §9, 10 §3 |

## Sobre el modelo

**¿Qué hace exactamente?**
Calcula en qué minuto llegaría el fuego a cada cuadrado de 30 m durante las próximas horas, sin bomberos, con seis escenarios meteorológicos (las previsiones de cinco modelos distintos y uno más con las rachas), y de ahí la probabilidad, las isócronas, la llama y la llegada a pueblos y carreteras. → 01, 08

**¿Es inteligencia artificial?**
No: es física (Rothermel 1972, Anderson 1983, tiempo mínimo de llegada). Uno de los cinco modelos meteorológicos de entrada es de IA (AIFS del ECMWF, el Centro Europeo de Previsiones Meteorológicas a Plazo Medio). La IA de corrección está planificada encima de la física, entrenada solo con fuego libre y siempre enseñada junto a la física sola. → 01, 10

**¿Qué tiene de propio frente a FARSITE o FlamMap?**
El núcleo físico es el mismo estándar, y es una ventaja: está validado. Lo propio es:
- la corrección empírica del matorral con 132 fuegos experimentales;
- el viento efectivo;
- la coherencia entre piezas (norte, hora, sectores de viento);
- el conjunto de 6 escenarios con probabilidad;
- los datos españoles y portugueses parcela a parcela (SIGPAC, COSc);
- la memoria de incendios, Sentinel-2 y el inicio robusto;
- sobre todo, la validación sistemática con un banco de 624 incendios reales simulados (158 con fuego libre en sus primeras 24 h) y una regla de adopción sin sesgo.

→ 06, 09

**¿Por qué fuego libre, sin bomberos?**
Por dos razones. Es lo único que se puede medir sin sesgo con datos reales (el perímetro final lleva dentro el trabajo de los bomberos). Y es la base necesaria para estudiar después los planes de ataque. → 07, 09

**¿Qué precisión tiene la velocidad?**
La fórmula reproduce la tabla publicada de referencia (Anderson 1982, razón 0,81–1,30 por modelo). En matorral, la corrección empírica acierta dentro de ×2 en el 81 % de 31 incendios reales no usados para ajustar, frente al 44 % de Rothermel sin corregir. → 06

## Sobre la validación

**¿Cómo sabéis que no está ajustado a vuestros propios incendios?**
- La zona oeste (401 incendios, 335 medibles) nunca se usó para ajustar (con la v25 acertaba allí igual o más que en Extremadura).
- Los 93 incendios nuevos de la ampliación del 25/10/2026 nadie los miró al elegir versión: en ellos la v27 mejora a la v26 con camino libre +5,2 [+1,7, +9,4].
- El matorral se corrigió con fuegos experimentales externos.
- Cada cambio se mide con la misma regla, se guardan todas las pasadas y se cuenta lo que no funciona.

→ 09

**¿Cambiasteis la regla de medida para que saliera bien la versión nueva?**
La regla se fijó el 24/10/2026. La v25 se confirmó después con incendios nuevos y con tres umbrales distintos (50, 100 y 200 MW), y siempre salió por delante. La v26 corrige un error de unidades demostrado: se adoptó por realismo, y con los tres umbrales también sale por delante de la v25.

Y lo comprobamos fuera de la muestra (26/10/2026): pasamos la v20, la v25, la v26 y FARSITE en 93 incendios que nadie miró al elegir la v26. La mejora en la extensión se repite entera (+8 puntos frente a la v25); la de la llegada no (empate), y así lo contamos. → 09 §7.1

**¿Por qué acertáis menos en Portugal?**
En los 75 incendios nuevos de Portugal la v26 acierta el 67 % de los frentes libres, pero las demás versiones y FARSITE, con las mismas entradas, aciertan lo mismo (62–68 %). No es la versión: es la región o sus datos (mapa de combustible, arranque, rumbo del viento). → 09 §7.1

**¿Qué no sabe medir el banco?**
- El tiempo meteorológico del banco es mejor que la previsión real de un incendio.
- Los satélites pasan pocas veces al día.
- Los flancos y el tamaño final llevan la extinción dentro.
- 158 incendios con fuego libre en las primeras 24 h no distinguen diferencias de 1–2 puntos (los intervalos de la llegada son de unos ±3 puntos).

→ 09

**¿Os comparáis con otros sistemas?**
Con las mismas entradas, frente a los modelos de referencia de EE. UU. (FARSITE/FlamMap y ELMFIRE en pyretechnics), Centinela acierta lo mismo o algo más. En los 158 incendios, con un escenario, la v27 llega a tiempo a más frentes libres que FARSITE (+6,5 puntos [+2,2, +10,9]) y su extensión coincide más con lo que ardió (+9,5 [+7,0, +12,1]). En los 65 de siempre, 89 % frente a 76 % en llegada y 0,821 frente a 0,722 en extensión. En los 93 incendios nunca usados para ajustar, la llegada empata (+2,4 [−3,1, +7,9]) y la extensión sigue por delante (+9,2 puntos). Con la v26 eran +4,0 y +6,0.
- Encontramos y corregimos un error en esa referencia: quemaba el matorral con la humedad de la hierba.
- Comparando con esa referencia encontramos un error propio: la elipse llevaba el viento en mi/h en lugar de m/s. Se corrigió en la v26 (con un escenario, la noche pasó del 26 % al 44 % en la medida antigua de 70 incendios). Después, con las pavesas de la v27, de noche y con camino libre el acierto por incendio pasó del 73 % (v26) al 85 % (50 incendios con focos nocturnos de camino libre, 6 escenarios).
- Se puede enseñar en público (decidido el 23/10/2026) con cifras medidas con las mismas entradas o con características que tengan fuente, y sin criticar a nadie.

→ 09

## Sobre los límites

**¿Dónde falla?**
- **A partir del segundo día:** el fuego libre simulado llega antes de tiempo. Lo más probable es que en la realidad los bomberos frenaran antes los flancos.
- **De noche:** con la v27 y camino libre acierta el 85 % por incendio, por debajo del 91 % del total (6 escenarios); lo que falla son sobre todo los frentes con la columna mandando. Ojo, según la medida falla hacia un lado u otro: con todos los focos y en versiones anteriores llegaba tarde; en los incendios largos, contando foco a foco, ahora llega antes (el 62 % de los focos nocturnos de camino libre en los 34 incendios de España y Extremadura de la calibración, un escenario).

No es la fórmula de velocidad: coincide con la tabla publicada. El mayor error, la elipse, ya está corregido. Lo que queda de la noche lo comparten todos los motores sin atmósfera, y lo del segundo día pide medir la extinción en los flancos. → 10

**¿Por qué pedís potencia de cálculo?**
Para un piloto de atmósfera acoplada al fuego en los incendios donde manda la columna de humo, que es donde fallan todos los motores sin atmósfera, también los de referencia. El banco da la lista de incendios y la medida para saber si el acoplado gana antes de gastar. → 10

**¿Qué pasa si falla Open-Meteo, WindNinja o Sentinel-2?**
- Un modelo meteorológico que no responde se salta y se anota.
- Sin WindNinja, el motor sigue con MicroMet.
- Sin escena de Sentinel-2, sigue sin ella.

La simulación solo se detiene si no hay ningún modelo meteorológico. → 03, 05

## Sobre la operación y la escala

**¿Cuánto tarda y qué máquina necesita?**
- Con 8 núcleos y sin tarjeta gráfica (medido con la v25): mediana de 28 s, máximo de unos 4 min en incendios muy grandes.
- Casi todo es WindNinja, que se puede precalcular para la región y dejaría el tiempo en segundos.
- La propagación en sí son segundos (compilada con numba, 4 escenarios a la vez).

→ 07, 09

**¿Se puede llevar a otra región?**
Sí. La rejilla y las capas de la zona oeste (Portugal y, al construirla, 8 provincias españolas con su SIGPAC; 443 millones de celdas) se construyeron en un día con los mismos scripts (`engine/prep_static.py`, `prep_sigpac.py`, COSc). Con la ampliación del 25/10/2026, el combustible ya cubre 21 provincias españolas, Ourense y Pontevedra incluidas. Hace falta un mapa de combustible de la región y su validación con incendios pasados. → 02

**¿Qué licencias tienen los datos y las dependencias?**
- Datos abiertos: Copernicus, OSM (ODbL), SIGPAC, COSc (CC BY 4.0), EFFIS, FIRMS, Potapov (CC BY) y Globe-LFMC (CC0).
- Open-Meteo: plan gratuito con condiciones de uso no comercial, y planes de pago o servidor propio (código abierto).
- WindNinja: programa del Servicio Forestal de EE. UU.; su licencia hay que comprobarla antes del despliegue comercial.
- pyretechnics (EPL-2.0) solo se usa en el banco, no en producción.

**¿Cómo se mantiene la calidad cuando se cambia algo?**
- Pruebas del núcleo sin red (`tests/ascuas/convenciones.py`).
- Procedimiento fijo de medida y adopción: skill `medir-cambio-motor`, con muestra rápida, banco entero, informe y veredicto.
- Cada versión se reproduce con sus variables, y cada resultado lleva su versión y configuración.

→ 09

**¿Qué ve el usuario y cómo se evita que se malinterprete?**
- Cada cifra con su escenario y su etiqueta: si es fuego libre o con extinción supuesta.
- La mediana y el peor caso.
- Nunca órdenes tácticas.
- La futura corrección por IA, siempre junto a la física sola.

→ 08

## Frases para la presentación

- «Es física validada, no una caja negra: las mismas ecuaciones que BehavePlus y FARSITE, comprobadas contra la tabla publicada.»
- «Lo medimos contra un banco de 624 incendios reales, y el veredicto sale de los 158 con fuego libre en sus primeras 24 h, con una regla que no puede contaminar la extinción: los frentes que nadie podía parar.»
- «En los 93 incendios que nadie miró al elegir la versión, acierta la hora de llegada con ±3 h de 7 de cada 10 frentes libres de las primeras 24 h (73 %, v28, 6 escenarios, cada incendio pesa igual); en los de España, de 9 de cada 10 (88 %).»
- «Sabemos dónde falla y por qué: comparándonos encontramos y corregimos nuestro propio error de unidades (v26), y con las pavesas (v27) la noche con camino libre pasó del 73 % al 85 %.»
- «Con las mismas entradas, acierta como los modelos de referencia de EE. UU. o algo más.» (Compararse en público está permitido con cifras medidas con las mismas entradas o características con fuente, sin criticar a nadie.)
