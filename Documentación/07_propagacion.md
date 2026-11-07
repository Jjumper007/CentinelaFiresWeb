# 07 · Propagación por el terreno

**En una frase:** en cada celda el fuego no avanza igual en todas direcciones sino con forma de elipse (rápido a favor del viento, lento en los flancos y la cola), y el algoritmo de tiempo mínimo de llegada calcula, como un navegador que busca la ruta más rápida, el primer minuto en que el fuego alcanza cada celda.

```mermaid
flowchart TD
    I["Celdas de inicio en el minuto 0<br/>→ cola de prioridad"] --> P["Sacar la celda con menor tiempo t"]
    P --> Q{"¿t > horizonte?"}
    Q -- sí --> FIN["Fin: mapa de minutos de llegada"]
    Q -- no --> H["Hora de la tabla: h = int(t/60)"]
    H --> V["Para cada uno de los 16 vecinos:"]
    V --> R["velocidad en la dirección del salto<br/>en el origen, celdas intermedias y destino<br/>(Rothermel + elipse + barrera)"]
    R --> B{"¿alguna velocidad = 0?"}
    B -- sí --> V
    B -- no --> T["t_vecino = t + distancia × media(1/velocidad)"]
    T --> U{"¿mejora el tiempo del vecino?"}
    U -- sí --> C["Guardar y meter en la cola"] --> V
    U -- no --> V
    V --> P
```

## 1. La forma elíptica (Anderson 1983)

Rothermel da la velocidad de la **cabeza**, $R_{max}$. En las demás direcciones el fuego va más despacio. Centinela usa la elipse de Anderson (1983), la de BehavePlus y FARSITE (`fire._ros`):

1. **Viento efectivo**, el que daría el mismo $\phi_e$ (viento más pendiente) en llano:
$$U_e = \left(\frac{\phi_e\,(\beta/\beta_{op})^{E}}{C}\right)^{1/B}\ [\text{ft/min}],\qquad U_{m/s} = 0{,}00508\,U_e$$

2. **Relación largo/ancho** de la elipse, con el viento en **m/s**, como la usa FARSITE (Finney 1998), acotada entre 1 y 8:
$$\frac{L}{B} = 0{,}936\,e^{0{,}2566\,U_{m/s}} + 0{,}461\,e^{-0{,}1548\,U_{m/s}} - 0{,}397$$

3. **Excentricidad** y **velocidad en la dirección** $\psi$, con el fuego en el foco trasero de la elipse y $\theta$ la dirección de la cabeza:
$$e = \frac{\sqrt{(L/B)^2-1}}{L/B},\qquad R(\psi) = R_{max}\,\frac{1-e}{1-e\cos(\psi-\theta)}$$

**Ejemplos** (desde la v26):
- Con 1,56 m/s (5,6 km/h) de viento efectivo, $L/B \approx 1{,}36$. La cola avanza al 19 % de la cabeza y los flancos, al 44 %.
- Con 2,2 m/s (8 km/h), $L/B \approx 1{,}59$. La cola va al 13 % y los flancos, al 35 %.

**Velocidad final de la celda:** $R(\psi)$ multiplicada por la barrera, la fracción de velocidad que deja pasar (documento 02).

> **El error de unidades corregido en la v26 (25/10/2026).** Hasta la v25, el motor pasaba a esta fórmula el viento en mi/h, un número 2,24 veces mayor que en m/s. Con 5,6 km/h salía $L/B \approx 2{,}2$ en lugar de 1,36: fuegos demasiado estrechos, flancos al 24 % en lugar del 44 % y cola al 6 % en lugar del 19 %.
> - **Cómo se encontró:** comparando con pyretechnics en terreno sintético. Con la misma velocidad de cabeza, sus flancos iban al doble. Su código usa la misma fórmula de Anderson con el viento en mi/h y los coeficientes 0,1147 y 0,0692, que son exactamente $0{,}2566/2{,}237$ y $0{,}1548/2{,}237$. La documentación de FARSITE (Finney 1998, RMRS-RP-4) confirma que con 0,2566 el viento va en m/s.
> - **Efecto medido:** sobre todo de noche y en las primeras 24 h (documento 09, apartado 6.6). `CENTINELA_ELIPSE=mph` reproduce la v25.
> - **En el exceso de condiciones suaves** (31/10/2026; 82 incendios de Extremadura, todo el horizonte), la elipse sube el tamaño de los incendios suaves de ×8,2 a ×15,4 el real. Es casi la mitad del salto hasta la v27 (×23,1). Casi todo lo que llega antes está después de las 24 h, cuando los incendios reales tenían medios encima (documento 10 §3).
> - **Más redonda que los incendios reales** (31/10/2026). Con el viento a media llama, la relación largo/ancho de Anderson queda por debajo de la de Alexander (1985), ajustada a incendios reales con el viento a 10 m. A 30 km/h da 1,75 en pasto, 2,44 en matorral alto y 1,33 bajo arbolado, frente a 2,82.
>   - En 7 de 8 incendios grandes del banco, el perímetro real es más alargado que el simulado.
>   - Con la misma carrera de la cabeza, una elipse más redonda quema más.
>   - Diagnóstico en `tests/ascuas/forma/informe_forma.md`. Variante por medir: `CENTINELA_ELONGA` ≈ 2 o la relación de Alexander (documento 10 §3).

**La elipse ×2 (por defecto desde la v28, 31/10/2026).** `CENTINELA_ELONGA` alarga la elipse manteniendo la velocidad de cabeza:

$$L/B = 1 + k\,(L/B_{\mathrm{Anderson}} - 1), \qquad k = 2 \text{ desde la v28 } (1 \text{ hasta la v27; tope } L/B = 12)$$

- **Flancos y cola, más lentos;** la cabeza, igual.
- **Por qué:** los incendios reales a 24 h son más alargados que la elipse de Anderson, y con la ×2 siguen siéndolo.
  - Llerena: 1,72 con la v27, 1,95 con la ×2 y 3,02 en EFFIS.
  - Casar de Cáceres: 1,33, 1,42 y 1,50.
  - Pinofranqueado: 1,42, 1,65 y 1,56.
  - Alexander (1985), ajustada con incendios reales, equivale con 30 km/h a multiplicar por 2,4 lo que la de Anderson pasa de redonda.
- **Medido sola** (158 incendios, fuego libre de 24 h): lo quemado en 24 h −31 %, con camino libre −2,1 (documento 09 §6.8).
- **Con 0,5** sirvió para detectar el error de unidades antes de encontrarlo en el código.
- **`CENTINELA_ELONGA=1`** vuelve a la elipse de la v27.

## 2. El algoritmo de tiempo mínimo de llegada

Es el mismo principio que el MTT (*Minimum Travel Time*, tiempo mínimo de llegada) de FlamMap (Finney 2002): el fuego llega a cada celda por el **camino más rápido** desde el inicio. Se resuelve con el algoritmo de **Dijkstra** sobre la rejilla, con una cola de prioridad implementada como montículo binario (`fire.mtt`, compilado con numba).

### 2.1 Los 16 vecinos

Desde cada celda el fuego puede saltar a 16 vecinas: las 8 de alrededor y los 8 «saltos de caballo» (2 celdas en una dirección y 1 en la otra).

```
        ·  K  ·  K  ·
        K  D  O  D  K          O: ortogonales (30 m)
        ·  O  ●  O  ·          D: diagonales (42,4 m)
        K  D  O  D  K          K: saltos de caballo (67,1 m)
        ·  K  ·  K  ·
```

Con solo 8 vecinos, un fuego circular saldría octogonal: las direcciones posibles van cada 45°. Con 16 hay direcciones cada 26,6° o 18,4°, y la forma se distorsiona mucho menos. Es la técnica habitual en los modelos raster de tiempo mínimo.

### 2.2 El tiempo de un salto

Un salto de caballo o diagonal cruza otras celdas por el camino, que pueden tener otro combustible, una carretera o un río. Por eso la velocidad se evalúa en varias muestras: origen, celdas intermedias y destino. El tiempo usa la **media armónica**, la correcta para tramos recorridos a distinta velocidad:

$$t_{vecino} = t + d\cdot\frac{1}{n}\sum_{k=1}^{n}\frac{1}{R_k(\psi)}$$

- $d$ es la distancia del salto.
- $\psi$ es su dirección.
- $R_k$ es la velocidad en la muestra $k$, con su propio combustible, pendiente, viento y barrera, pero en la dirección del salto.

Si en alguna muestra la velocidad es cero (agua, roca, urbano, o combustible por encima de su humedad de extinción), el salto queda **bloqueado**. Así el fuego no «salta» un río en diagonal.

Opción `ladera` (apagada): medir el salto sobre la superficie inclinada y no en planta, porque la velocidad de Rothermel es sobre el terreno. Es más correcto, pero empeoró el banco (−0,32), por el mismo motivo que la hora (documento 04).

### 2.3 La hora de las tablas

El tiempo meteorológico es horario. Para un instante $t$ (minutos desde el inicio), el núcleo usa la fila $h = \lfloor t/60\rfloor$ de las tablas (`fire._hora`), contando horas enteras desde el inicio. Con la opción `hora` (apagada) usaría el dato horario más cercano a la hora real.

### 2.4 Por qué es rápido

- Compilado a código máquina con **numba** (`@njit(cache=True, nogil=True)`), sin el cerrojo de Python. Cada escenario corre en su propio hilo (4 a la vez por defecto) y se aprovechan los núcleos de la máquina.
- Las tablas de Rothermel se calculan una vez por escenario; el núcleo solo consulta, interpola y suma vectores.
- Cada celda se fija una sola vez: la primera vez que sale de la cola, su tiempo ya es el mínimo, como en Dijkstra.
- La propagación de una ventana de 24 h con 6 escenarios tarda unos segundos. El tiempo de una simulación se va casi todo en WindNinja (medido con la v25 en 8 incendios de Extremadura con 8 núcleos, documento 09 §8; la v27 no se ha cronometrado en el banco).

## 3. El inicio del fuego

```mermaid
flowchart LR
    Q{"¿Qué inicio hay?"} -->|"perímetro y frentes activos"| A["Arde el borde del perímetro<br/>(o el borde a menos de 500 m de los frentes)<br/>el interior, sin combustible"]
    Q -->|"foco de satélite"| B["Arde toda la huella del píxel<br/>(el fuego ya tenía tamaño)"]
    Q -->|"un punto"| C["Inicio robusto A0 (grueso150)"]
```

**Inicio robusto A0** (`motor/inicio.py`, v20). Un punto suele caer en una carretera, una cuneta o un camino:
1. Se toma la celda con combustible más cercana **fuera de vías**, a un lado y al otro de la vía (hasta 300 m).
2. Además, la vegetación «de verdad» más cercana a cada lado a menos de **150 m**: celdas con combustible cuyo entorno de 3 × 3 también lo es, al menos 90 m de ancho, y no una tira suelta entre barreras.

**Por qué:** en Casas de Millán (A-66, 2026) el punto oficial caía en una tira de 30 m encerrada entre barreras. Con el inicio antiguo el fuego no salía: 240 ha en 24 h frente a más de 7.700 ha desde 40–60 m. Con A0, la coincidencia pasó de 0,01 a 0,49 sin empeorar ningún otro incendio más de 5 puntos (37 incendios desde un punto y 29 desde la carretera más cercana).

### 3.1 Recálculo con un frente observado (01/11/2026)

Una simulación en marcha se puede corregir con lo que se ve de verdad en la hora t: el perímetro que ve un dron (la foto alta o el cono de su cámara), una pasada del satélite o un perímetro dibujado en el mapa, casi siempre más pequeño que el simulado. `motor/recalculo.py` (`recalcular`):

1. **Lo observado hasta t queda como quemado.** Dentro del perímetro, cada celda conserva la hora de llegada que tenía en la simulación anterior, acotada a t; sin simulación anterior, todo queda quemado a la hora t. Lo que ya había ardido al empezar (la primera pasada del satélite) sigue contando desde la hora 0.
2. **Lo simulado fuera del perímetro se descarta:** vuelve a tener combustible.
3. **El fuego sigue desde el borde observado** (o solo desde la parte del borde a menos de 500 m de los frentes activos o de los puntos de frente que se den) **a partir del minuto t, con la misma meteorología:** el núcleo toma las tablas de la hora de llegada, así que de t en adelante usa las series de esa hora. No se pide nada nuevo a Open-Meteo.

**Cómo entra en el motor.** `sim.run` admite en `ignicion` la clave `minuto`: el borde arde en ese minuto en vez de en t0 (son las celdas de ignición con ese tiempo). Sin `minuto` el motor no cambia: `tests/pruebas.sh` sigue dando IDENTICO (01/11/2026). La entrada es un GeoJSON en lon, lat (geometría, Feature o FeatureCollection) con su hora UTC y, si se tienen, los frentes activos (GeoJSON) o una lista de puntos del frente.

**Dónde se usa:** el visor (`POST /api/trabajos/{id}/recalcular`; `visor/LEEME.md`), la API de pruebas (`observado` en `POST /api/simular`; documento 15, apartado 3.6) y, desde ahí, la pantalla de drones de Dani (documento 16, apartado 7).

**Comprobado con Cáceres 2025** (278488, 15/08/2025; `tests/regresion/recalculo.py`: meteorología en caché, sin red ni Sentinel-2, 6 escenarios, mediana de los escenarios). El frente observado es lo que el satélite había visto en su pasada de las 14:18 UTC (+3 h 56 min, 29 focos):

| | A la hora del frente | 6 h | 12 h | 24 h |
|---|---|---|---|---|
| Simulación original | 2.732 ha | 5.641 ha | 10.929 ha | 15.025 ha |
| Observado | 374 ha (132 ya al empezar) | | | |
| Recalculada | 374 ha | 2.492 ha | 7.827 ha | 11.738 ha |

Se descartan 2.357 ha simuladas de más; a las 24 h el pronóstico baja un 22 % (el perímetro final de EFFIS fue de 3.739 ha). La simulación tardó 40 s y el recálculo, 36 s. Lo que no corrige: la velocidad del motor después de t, que es la misma; un frente más pequeño dice dónde está el fuego, no cuánto va a correr (para eso está la IA de corrección, `docs/plan_ia_correccion.md`).

**Pruebas:** `ignicion_en_el_minuto_t_desplaza_los_tiempos_con_el_mismo_tiempo` y `recalculo_coloca_la_rejilla_previa_por_su_georreferencia_y_lee_geojson` en `tests/regresion/unitarias.py` (sin red), y `tests/regresion/recalculo.py` con el banco.

## 4. Focos secundarios por pavesas (encendidos desde la v27; con la intensidad que llega y umbral de viento desde la v28) y lo que el núcleo sabe hacer y está apagado

**Pavesas (v27, 26/10/2026).** Un frente muy intenso lanza trozos encendidos que el viento lleva por delante. Si prenden, abren un foco nuevo que avanza sin esperar al frente principal: así salta ríos, carreteras y cortafuegos.
- **En el núcleo** (`fire.mtt`): cada celda que arde con más de 1.000 kW/m y algo de viento lanza un número aleatorio de pavesas, de media K × intensidad (MW/m) por celda de 30 m.
  - Caen a favor del viento a una distancia aleatoria de media $10\,I^{0{,}3}U^{0{,}55}$ m, con 100 m de dispersión lateral y hasta 3 km. Ejemplos: con 10.000 kW/m y 5 m/s, unos 380 m; con 30.000 kW/m y 10 m/s, unos 780 m.
  - Prenden con la probabilidad de Schroeder (1969), según la temperatura, el sol y la humedad del fino: de noche a 20 °C con el fino al 8 %, ~37 %; de tarde al sol con el fino al 4 %, ~80 %.
  - El foco nuevo arde 10 minutos después.
- **Lo único calibrado es K = 0,1** (pavesas por celda y MW/m). Se pasaron 0,02, 0,05, 0,1 y 0,2 por los 158 incendios con un escenario y aciertan casi lo mismo. K = 0,2 tarda hasta 145 veces más en algunos incendios; con K = 0,1 el coste es pequeño, pero no se ha cronometrado aparte.
- **Medida con 6 escenarios** (fuego libre de las primeras 24 h, frente a la v26, cada incendio pesa igual):
  - llegada con camino libre, +4,2 [+1,8, +7,1] (del 87 % al 91 %);
  - a más de 5 km, +28,4 (del 46 % al 74 %); de noche, +11,9;
  - extensión, +3,1 [+1,9, +4,4];
  - lo simulado que se vio arder, igual (85 %);
  - en los 93 incendios nuevos, con camino libre, +5,2 [+1,7, +9,4].
- **Limitaciones:**
  - es aleatoria, con semilla fija por escenario (el mismo incendio da siempre lo mismo), y la mediana de los 6 escenarios la suaviza;
  - no llega a las pavesas de varios kilómetros (las tiras de corteza del eucalipto);
  - ese tope, la distancia media y la dispersión son los de ELMFIRE, sin calibrar con nuestros incendios;
  - se lanzan desde 0,5 m/s de viento, así que con viento casi en calma también hacen saltos. En Robledo (30/10/2026, con 1–2 m/s) doblaban la superficie a 24 h;
  - en el exceso del banco (31/10/2026; 82 incendios de Extremadura, todo el horizonte), suben el tamaño de los incendios suaves de ×15,4 a ×23,1 el real, y los focos suaves que llegan pronto, del 32,2 % al 38,6 %. De esos 35 focos, 23 son de un solo incendio, Llerena (2025) (documento 10 §3).

**Pavesas con umbral de viento (30/10/2026, medido y no adoptado; apagado).** Con `CENTINELA_PAVESAS_VIENTO="u0,u1"` (m/s a 20 pies), el número de pavesas se multiplica por una rampa suave que va de 0 con `u0` a 1 con `u1`. La idea física: con poco viento la columna sube recta y las pavesas caen junto al frente.
- **Con 2 y 5 m/s:**
  - **Robledo** baja un 39 % a 24 h (de 12.492 a 7.566 ha, con la misma previsión).
  - **El fuego libre de las primeras 24 h** (158 incendios, 6 escenarios) apenas cambia: llegada −0,09 [−0,89, +0,62]. La extensión, en cambio, baja 0,48 [−0,89, −0,15].
  - **El exceso del banco** (`exceso.py`, 82 incendios de Extremadura, todo el horizonte) casi no se mueve: los focos suaves que llegan antes de tiempo pasan del 38,6 % al 37,5 %, y el tamaño de los incendios suaves, de ×23,1 a ×21,8.
- **No cumple el criterio fijado antes de medir** (documento 10 §3; `tests/ascuas/banco/informes/ronda1_suaves_veredicto.md`).

**Desde la v28 (31/10/2026) van por defecto** la intensidad que llega (`CENTINELA_PAVESAS_I=llegada`), el umbral de viento (`CENTINELA_PAVESAS_VIENTO=2,5`) y el matorral hacia la cabeza (`CENTINELA_MATORRAL_FORMA=cabeza`). La aceleración y la propagación sostenida siguen apagadas, por ser física nueva. Lo que sigue es cómo se probaron.

**Piezas contra el exceso de extensión (31/10/2026, programadas y apagadas; en el banco).** Juan pidió ejecutar el plan de `tests/ascuas/banco/informes/lo_que_ve_la_regla.md`. Cuatro de las piezas son de la revisión independiente del 30/10 (P2, P4, P7 y P9). Todas van detrás de un interruptor, y con todos apagados la v27 sale idéntica (`tests/pruebas.sh`: identidad del incendio 278488 con 6 escenarios).
- **`CENTINELA_PAVESAS_I=llegada`.** Las pavesas salen con la intensidad del frente que quema la celda, la de la velocidad con que llegó (`RA`). En la v27 sale con la intensidad de la cabeza aunque la celda la queme un flanco o la cola; es la intensidad de Byram del frente que pasa.
- **`CENTINELA_ACEL=0,115`** (por minuto). Un foco nacido de una pavesa crece como 1 − e^(−0,115·t) hasta su régimen: el 90 % a los 20 min, como las igniciones puntuales del sistema canadiense FBP (ec. 70, t en minutos; FARSITE usa lo mismo). En la v27 arde en régimen a los 10 min. Cada salto se resuelve con la integral exacta de esa velocidad; la primera versión, que la evaluaba a mitad del salto nominal, frenaba como si fuera 0,06 (revisión del 31/10). El fuego del inicio del banco ya está establecido y no acelera; con `CENTINELA_ACEL_INICIO=1` acelera también.
- **`CENTINELA_MATORRAL_FORMA=cabeza`.** El factor del modelo empírico del matorral va entero en la cabeza y se apaga hacia los flancos con cos², así que flancos y cola son los de Rothermel. El modelo empírico se ajustó con la velocidad de cabeza; en la v27 multiplica toda la elipse.
- **`CENTINELA_ELIPSE=alexander`.** La relación largo/ancho de Alexander (1985), ajustada con incendios reales, con el viento abierto a 10 m equivalente. A 30 km/h da 2,82, frente a 1,75 de Anderson en m/s en pasto. **Con viento muy flojo es más redonda:** con 1,5 m/s en jaral, 1,05 frente a 1,14.
- **`CENTINELA_MATORRAL_UMBRAL="b0,bU,bM[,bH[,umbral]]"`.** Propagación sostenida en el matorral (4, 5 y 6): una probabilidad logística del viento a 10 m (km/h), la humedad del fino (%) y la altura del lecho, que multiplica R0 hora a hora o, con umbral, lo deja en 0 o en 1.
  - **El único modelo publicado con coeficientes legibles** es el de Cruz et al. (2013), para el mallee-heath de Australia: P = 1 / (1 + e^−(14,62 + 0,207·U10 − 1,872·M − 0,304·C)), sostenido si P > 0,5, con C la cobertura del arbolado. Viene de la implementación del CSIRO en Spark y el artículo no se pudo leer (confianza media; `research_notes/Piezas contra el exceso/fuentes.md`).
  - **Sin arbolado,** el fuego solo se sostiene con el fino por debajo de un 8–11 %, según el viento. Es de otro matorral, australiano y con huecos: en el tojo atlántico se propaga hasta un 19 % (Anderson y Anderson 2010). Se mide como prueba de sensibilidad, no como ajuste.
  - **Se mide en su forma suave,** `"14.62,0.207,-1.872,0"`: R0 por la probabilidad. Con el umbral en escalón, el núcleo mira cada celda una sola vez, a su hora de llegada, y el borde que alcanza de noche muere para siempre: en el jaral sintético, la superficie a 12 h era la misma que a 6 h. En su forma suave, de noche avanza muy despacio y sigue al día siguiente: 923 ha a 6 h y 966 a 12 h sin pavesas.
- **Prueba sintética de cordura del revisor** (`tests/ascuas/cordura.py`: jaral llano con 1,5 m/s; la superficie con pavesas no puede pasar de 1,3 veces la de sin ellas a 6 h):

  | Variante | Con pavesas, 6 h | Sin pavesas, 6 h | Cociente |
  |---|---|---|---|
  | v27 | 8.890 ha | 1.652 ha | ×5,38 |
  | Intensidad del frente que llega | 7.451 | 1.652 | ×4,51 |
  | Aceleración de los focos | 5.520 | 1.652 | ×3,34 |
  | Matorral hacia la cabeza | 7.289 | 1.150 | ×6,34 |
  | Elipse de Alexander | 11.269 | 2.384 | ×4,73 |
  | Propagación sostenida (Cruz 2013, suave) | 5.390 | 923 | ×5,84 |
  | Intensidad que llega + aceleración | 4.322 | 1.652 | ×2,62 |
  | Las dos + matorral hacia la cabeza | 3.642 | 1.150 | ×3,17 |

  Ninguna pasa sola ni junta. Según el revisor, la única que pasa es el umbral de viento de las pavesas (con 3 m/s, el jaral vuelve a lo de sin pavesas).
- **Resultado en el banco (31/10/2026): ninguna cumple, ni sola ni juntas, y siguen apagadas** (`tests/ascuas/banco/informes/ronda2_piezas_veredicto.md`; documento 09 §6.7).
  - **Lo quemado en las primeras 24 h** (158 incendios, 6 escenarios, frente a la v27): aceleración −9 %, intensidad que llega −11 %, matorral hacia la cabeza −17 %, Alexander −17 % y propagación sostenida −31 %, esta muy desigual. Las tres primeras juntas, −32 %: de ×11,3 a ×7,6 el perímetro final de EFFIS, y a todo el horizonte (82 de Extremadura), de ×29,5 a ×25,3.
  - **La llegada a los focos libres** se mantiene con la aceleración, la intensidad que llega y las tres juntas (de +0,1 a +0,2 frente a la v27 al mismo horizonte), y baja con Alexander (−0,9) y la sostenida (−1,5). Todas pierden algo en la extensión, porque la regla solo la mide cerca de los focos.
  - **El exceso de Juan Carlos** baja del 0 al 13 % (se pedía un 20 %). Robledo va del +21 % (Alexander, más redonda con poco viento) al −68 % (sostenida).
- **Estrategia regresiva** (Juan, 31/10/2026): desde ahora no se añade física. La aceleración y la propagación sostenida quedan fuera; la intensidad que llega y el matorral hacia la cabeza tocan piezas que ya existen y siguen en juego (documento 10 §3).
  - **Ronda 1, cada palanca sola** (documento 09 §6.8). Lo quemado en 24 h, que con la v27 es ×11,3 el perímetro final de EFFIS, queda así:
    - la elipse ×2 con la misma cabeza (`CENTINELA_ELONGA=2`, $L/B = 1 + 2\,(L/B_{\mathrm{Anderson}} - 1)$), en ×7,3;
    - K = 0,02 en las pavesas, en ×8,8;
    - sin el escenario de rachas, en ×10,3;
    - sin el viento efectivo, en ×10,5.
  - **La ladera y la hora real** casi no cambian el tamaño.
  - **Ronda 2, combinaciones:** K = 0,02, la elipse ×2, el matorral hacia la cabeza y sin viento efectivo dan ×4,2; con las pavesas a la intensidad que llega, ×3,9. Cuestan unos 7 puntos de camino libre, casi todos en las primeras 12 h.
  - **Ronda 3, pavesas con base física:** en lugar de bajar K, salen con la intensidad del frente que llega y solo con viento. Es `CENTINELA_PAVESAS_VIENTO=2,5`: el número de pavesas se multiplica por una rampa suave, $s(t) = 3t^2 - 2t^3$ con $t = (u - 2)/(5 - 2)$ acotado a [0, 1] y $u$ el viento a 20 pies en m/s. Con la elipse ×2, el matorral hacia la cabeza y sin viento efectivo, dan ×4,5 y −5,8 de camino libre: es la que menos pierde, y la única que pasa la prueba de cordura (documento 09 §6.8).

| Pieza | Qué hace | Estado |
|---|---|---|
| **Extinción** (`CENTINELA_EXTINCION`) | El frente cuya llama no supera lo que pueden parar los medios (1,2 m herramientas de mano; 2,4 m autobombas y maquinaria; 3,4 m con medios aéreos, solo de día) queda controlado o frenado, desde unas horas después del inicio. Opción de no atacar la cabeza (ataque por flancos y cola) | Mejora mucho el tamaño final (error típico frente a EFFIS de ×7,1 a ×2,3), pero los frentes que nadie podía parar bajan del 57 % al 30 % de acierto: el motor cree controlables cabezas que no lo eran. Ninguna variante es realista en las dos cosas. Centinela simula **fuego libre**, y los planes de ataque vendrán después sobre esa base |
| **Paso a copas** (`CENTINELA_COPAS`) | Si la intensidad de superficie supera la crítica de Van Wagner (1977), $I_0 = (0{,}010\,\mathrm{CBH}\,(460+25{,}9\,\mathrm{FMC}))^{1{,}5}$, la velocidad pasa a la de copas de Cruz y otros (2005), $R_a = 11{,}02\,U_{10}^{0{,}90}\,\mathrm{CBD}^{0{,}19}\,e^{-0{,}17\,M}$ (activo si $R_a\,\mathrm{CBD}/3\ge 1$). CBH: altura de la base de las copas; CBD: densidad de las copas; FMC: humedad del follaje | En prueba. Hoy sirve solo para el **indicador de copas** de la ficha, con la altura de copas (0,30 × altura en pinar y 0,25 × altura en bosque con restos) y su densidad (0,12 y 0,10 kg/m³) |
| **Focos secundarios** (`CENTINELA_PAVESAS`, **encendido desde la v27**, K = 0,1 pavesas por celda y MW/m) | Las celdas con más de 1.000 kW/m lanzan pavesas a favor del viento: distancia lognormal de media $10\,I^{0{,}3}U^{0{,}55}$ (como ELMFIRE), dispersión lateral de 100 m, hasta 3 km; prenden con la probabilidad de Schroeder (1969) y 10 min de retraso | Adoptado el 26/10/2026. Barrido de K (0,02, 0,05, 0,1, 0,2) en los 158 incendios: aciertan casi lo mismo, y K = 0,2 tarda hasta 145 veces más en algunos incendios (con K = 0,1 el coste es pequeño y no se ha cronometrado aparte). La aleatoriedad tiene semilla fija por escenario: el mismo incendio da siempre lo mismo |
| **Escenarios perturbados** (`CENTINELA_PERTURBA`) | Más escenarios con viento, dirección y velocidad variados | En validación (documento 03) |

## Preguntas que suelen hacer

- **«¿Por qué tiempo mínimo de llegada y no un modelo de frentes (como FARSITE) o de conjuntos de nivel (como ELMFIRE)?»** Los tres son estándar. El tiempo mínimo de llegada es el más rápido y robusto con condiciones que cambian cada hora y varios escenarios, y da directamente el minuto de llegada en cada celda, que es lo que se necesita para avisar. Con las mismas entradas (un escenario), en los 158 incendios del banco con fuego libre de las primeras 24 h, Centinela (v27) acierta más que FARSITE/FlamMap: +6,5 puntos [+2,2, +10,9] en la llegada a ±3 h y +9,5 [+7,0, +12,1] en la coincidencia de la extensión (documento 09 §7.2; con la v26, +4,0 y +6,0, §7.1). La ventaja en extensión va con un fuego mayor: en los incendios de 1.000 ha o más, FARSITE quema ×8,5 el real y la v27 ×19,1, y la coincidencia solo mira a menos de 1 km de los frentes libres (09 §9). La v28 queda en ×9,1, casi como FARSITE. Su comparación con FARSITE en la llegada y la extensión está sin repetir. ELMFIRE no se ha vuelto a pasar con esa medida; antes acertaba lo mismo que FARSITE o menos.
- **«¿Y el fuego de copas?»** Está implementado pero en prueba. ELMFIRE, que sí lo simula, no acertó más que el modelo solo de superficie en el banco. Falta repetirlo sobre la v27, y en Portugal el eucalipto (que la COSc lleva al matorral, modelo 6) no puede pasar a copas.
- **«¿Y las pavesas?»** Encendidas desde la v27. Desde la v28 salen con la intensidad del frente que quema cada celda, no con la de la cabeza, y solo con viento: con viento casi en calma la columna sube recta y no hay saltos. Son lo que más ha mejorado las carreras largas: con camino libre y a más de 5 km, del 46 % (v26) al 74 % (v27) de frentes a tiempo (158 incendios, fuego libre de las primeras 24 h, 6 escenarios).
- **«¿Cómo se representan las carreteras?»** Como celdas que dejan pasar un porcentaje de la velocidad (del 5 % en autovías al 90 % en caminos de servicio). Se cruzan despacio, no son muros, como pasa en la realidad cuando hay viento.
