# 01 · Qué es el motor y cómo funciona una simulación

**En una frase:** a partir de un punto (o un incendio ya en marcha) y una hora, el motor calcula en qué minuto llegaría el fuego a cada cuadrado de 30 m del terreno durante las próximas horas, repitiendo el cálculo en 6 escenarios (5 modelos meteorológicos + uno de rachas) para dar también la probabilidad.

## 1. Qué tipo de modelo es

- **Físico y determinista.** La velocidad del fuego sale de ecuaciones de transferencia de calor y combustión validadas con fuegos experimentales: el modelo de Rothermel (1972). No es una red neuronal ni un ajuste estadístico a incendios pasados. Con las mismas entradas da siempre el mismo resultado.
- **De conjunto (*ensemble*).** No da una sola respuesta. Simula a la vez varios escenarios, uno por modelo meteorológico más uno de rachas, y la probabilidad de que el fuego llegue a una celda es la fracción de escenarios en que llega.
- **Raster, de tiempo mínimo de llegada.** El territorio es una rejilla de celdas de 30 m y el fuego avanza de celda en celda por el camino más rápido. Es el mismo enfoque que el MTT (*Minimum Travel Time*, tiempo mínimo de llegada) de FlamMap (Finney 2002).
- **Sin bomberos por defecto («fuego libre»).** Simula cómo se expandiría el fuego si nadie lo atacara. Es lo que hace falta para estudiar después dónde atacarlo, y también es lo único que se puede medir sin sesgo con datos reales (ver el documento 09).

## 2. Qué entra y qué sale

```mermaid
flowchart TB
    subgraph IN["Entra"]
        i1["Inicio: punto (lon, lat) y hora UTC<br/>o perímetro y frentes activos"]
        i2["Horizonte: horas a simular (por defecto 24)"]
        i3["Modelos meteorológicos (por defecto 5)"]
        i4["Opcional: viento observado en el sitio,<br/>Drought Code, Sentinel-2"]
    end
    subgraph OUT["Sale"]
        o1["A[escenario, fila, columna]:<br/>minuto de llegada del fuego"]
        o2["Series meteorológicas usadas<br/>(viento, humedad, temperatura) por escenario"]
        o3["Metadatos: versión, configuración,<br/>modelos que fallaron, modo de extinción"]
    end
    IN --> MOTOR(("sim.run")) --> OUT
```

La salida básica es una pila de mapas, uno por escenario, con el minuto de llegada en cada celda (1e30 si no llega en el horizonte). Todo lo demás se deriva de esa pila: la probabilidad, las isócronas, la longitud de llama, la llegada a pueblos y carreteras (documento 08).

## 3. Una simulación paso a paso

Es la función `run()` de `motor/sim.py`. Cada paso es una función del mismo módulo.

```mermaid
flowchart TD
    A["1 · Ventana alrededor del foco<br/>(semilado = 1,2 km por hora, entre 12 y 45 km)<br/>relieve · combustible · barreras"] --> B
    B["2 · Memoria de incendios<br/>lo quemado en los 3 últimos años arde como pasto disperso"] --> C
    C["3 · Incendio en marcha (si se da)<br/>arde su borde; dentro no queda combustible"] --> D
    D["4 · Sentinel-2 en segundo plano<br/>cultivo que sigue verde en verano → no arde como pasto"] --> E
    E["Relieve: pendiente y orientación<br/>Viento sobre el relieve: WindNinja (8 direcciones)<br/>Humedad viva (mes o Drought Code)"] --> F
    F["5 · Escenarios meteorológicos<br/>un escenario por modelo + uno de rachas<br/>(+ viento observado si lo hay)"] --> G
    G["6 · Celdas de inicio<br/>punto robusto (A0), huella del píxel o borde del incendio"] --> H
    H["7 · Cada escenario por el núcleo<br/>tablas de Rothermel por combustible y hora → fire.mtt<br/>(4 escenarios a la vez)"] --> I
    I["8 · Resultado<br/>pila de minutos de llegada + metadatos"]
```

### Detalle de cada paso

| Paso | Qué hace | Por qué | Código |
|---|---|---|---|
| 1. Ventana | Recorta de la rejilla regional un cuadrado centrado en el foco: semilado = mín(45, máx(12, 1,2 × horas)) km. Para 24 h, 28,8 km de semilado (57,6 km de lado, unos 3,7 millones de celdas) | No hace falta simular toda la región, solo hasta donde puede llegar el fuego | `window_for`, `load_window` |
| 2. Memoria de incendios | Los perímetros de EFFIS (sistema europeo de información de incendios forestales, que publica los perímetros quemados) de los 3 años anteriores pasan a combustible 21 (pasto disperso) | Donde ardió hace poco queda poco combustible: el fuego avanza peor | `burned_recently` |
| 3. Incendio en marcha | Si se da un perímetro: se rellenan sus huecos, arde el borde (o solo el borde a menos de 500 m de los frentes activos) y el interior queda sin combustible | Para simular desde la situación actual de un incendio, no desde su origen | `ignicion_celdas` |
| 4. Sentinel-2 | En un hilo aparte busca la escena despejada más reciente (hasta 45 días) y calcula NDVI y NDMI (índices de verdor y de humedad de la vegetación). En verano, pasto agrícola con NDVI ≥ 0,55 pasa a 94 (regadío) | Un maizal o un prado regado en agosto no arde como rastrojo seco | `_s2_start`, `_s2_apply`, `motor/s2.py` |
| 5. Escenarios | Pide a Open-Meteo la serie horaria de cada modelo (desde 72 h antes para la humedad lenta) y monta un escenario por modelo y uno de rachas | La meteorología es lo que más se equivoca: varias previsiones dan la incertidumbre | `_escenarios_meteo`, `weather_series` |
| 6. Inicio | Desde un punto, **inicio robusto (A0)**: si el punto cae en algo que no arde (una carretera, una cuneta), busca combustible cerca: la celda con combustible más cercana fuera de vías, a cada lado, y la vegetación «de verdad» más cercana a menos de 150 m | Un foco en una cuneta no debe quedarse encerrado entre carreteras (caso Casas de Millán) | `_celdas_inicio`, `motor/inicio.py` |
| 7. Núcleo | Para cada escenario: tablas de Rothermel por combustible y hora, factor del matorral, viento efectivo y el algoritmo de tiempo mínimo de llegada | Es el cálculo físico del fuego | `_simula_escenario`, `fire.build_tables`, `fire.mtt` |
| 8. Resultado | Pila de llegadas, series por escenario, capas y metadatos (versión, configuración, modelos sin respuesta, si es fuego libre) | Lo consumen las pantallas, la ficha, la API y el banco | `res` al final de `run()` |

## 4. Organización del código

```mermaid
flowchart LR
    CLI["__main__.py<br/>línea de órdenes"] --> SIM
    API["API y alerta automática<br/>(engine/centinela/auto.py)"] --> SIM
    BANCO["Banco de pruebas<br/>(tests/ascuas/banco/corre.py)"] --> SIM
    SIM["sim.py<br/>orquestación"] --> FIRE["fire.py<br/>física y núcleo"]
    SIM --> METEO["meteo.py<br/>Open-Meteo"]
    SIM --> WN["windninja.py"]
    SIM --> S2["s2.py"]
    SIM --> INI["inicio.py"]
    SIM --> FWI["fwi.py"]
    SIM --> PROD["products.py<br/>(salidas para pantallas)"]
```

- El paquete `motor/` está **aislado** del resto del sistema desde el 23/10/2026: las aplicaciones, la API y el banco lo usan, pero el motor no depende de ellos.
- Lo pesado va compilado con **numba** (`@njit(cache=True, nogil=True)`): el núcleo de propagación corre a velocidad de C y sin el cerrojo de Python, así que varios escenarios se calculan a la vez en hilos (`CENTINELA_HILOS`, 4 por defecto).
- Bibliotecas: numpy, numba, scipy, rasterio (GDAL), shapely, pyproj, requests. WindNinja es un programa externo del Servicio Forestal de EE. UU. que se llama una vez por ventana.

## 5. Configuración: qué está encendido en la v28

La configuración va por variables de entorno. Así cada versión anterior se puede reproducir exactamente y cada pieza nueva se puede medir encendida y apagada.

| Pieza | Variable | v28 | Medido en el banco |
|---|---|---|---|
| Inicio robusto (A0) | `CENTINELA_INICIO` | `grueso150` | Casas de Millán de 0,01 a 0,49 de coincidencia, sin empeorar ningún incendio más de 5 puntos |
| Viento sobre el relieve | `CENTINELA_WINDNINJA` | encendido (desde v22) | Neutro en el banco (−0,06), adoptado por ser más físico que MicroMet |
| MicroMet | `CENTINELA_VR` | solo si falla WindNinja | +0,34 (v21) |
| Coherencia entre piezas | `CENTINELA_COHERENCIA` | `defecto` | +0,49 (v23) |
| Viento efectivo | (coherencia `viento_efectivo`) | **apagado (desde v28)** | +0,38 (v24). Era una cota por arriba; sin él, lo quemado en 24 h baja un 7 % y la llegada queda igual (−0,2 [−0,5, +0,1]) |
| Matorral empírico | `CENTINELA_MATORRAL` | encendido | +0,45 (v25); con la regla de fuego libre, +4,9 puntos [+2,0, +8,3] |
| **Matorral solo hacia la cabeza** | `CENTINELA_MATORRAL_FORMA` | **`cabeza` (desde v28)** | El modelo empírico se ajustó con la velocidad de cabeza; flancos y cola, los de Rothermel. Sola: lo quemado en 24 h −17 % (documento 07) |
| Elipse con el viento en m/s | `CENTINELA_ELIPSE` | `ms` (desde v26) | Corrige un error de unidades: +1,4 [−3,0, +5,9] con 6 escenarios; +3,8 [+0,2, +7,9] con uno. Primeras 24 h: del 70 % al 79 % de frentes libres |
| **Elipse ×2 con la misma cabeza** | `CENTINELA_ELONGA` | **2 (desde v28)** | Los incendios reales a 24 h son más alargados que la elipse de Anderson (Alexander 1985 con viento fuerte). Sola: lo quemado en 24 h −31 %, camino libre −2,1 |
| Escenario de rachas | (argumento `gust_member`) | encendido | Sin él, −0,95 |
| Extinción | `CENTINELA_EXTINCION` | **apagada (fuego libre)** | Ver documento 10 |
| Paso a copas en la propagación | `CENTINELA_COPAS` | apagado (solo indicador) | En prueba |
| Focos secundarios (pavesas) | `CENTINELA_PAVESAS` | 0,1 (desde v27) | Primeras 24 h, 158 incendios, 6 escenarios, frente a la v26: llegada con camino libre +4,2 [+1,8, +7,1]; a más de 5 km +28,4; de noche +11,9; extensión +3,1 [+1,9, +4,4] (documento 07 §4 y 09) |
| **Pavesas con la intensidad del frente que llega y solo con viento** | `CENTINELA_PAVESAS_I`, `CENTINELA_PAVESAS_VIENTO` | **`llegada` y `2,5` (desde v28)** | Cada celda lanza con la intensidad del frente que la quema, no con la de la cabeza; con viento casi en calma, la columna sube recta y no hay saltos (de 0 con 2 m/s a enteras con 5 m/s). Juntas recortan un 20 % en 24 h sin bajar la llegada, y pasan la prueba de cordura |
| Cinturón térmico | `CENTINELA_CINTURON` | apagado | Neutro (−0,06) |
| Viento que crea el propio incendio (potencial pirogénico) | `CENTINELA_PIRO` | apagado y descartado en esta forma | Probado el 26/10/2026 en 13 incendios (un escenario): frena el fuego en vez de acelerar las carreras; retrasa la llegada (mediana +0,1 a +1,8 h) y empeora las carreras lentas. No se pasó por el banco entero (documento 05 §6) |
| Secado al sol según el sol real | `CENTINELA_SECADO` | ventana fija 9–19 h | Sin efecto medible (−0,1) |

Las cifras con un decimal (+0,34, +0,49…) son del «balance» de la regla antigua: la media de las mejoras en forma y llegada sobre 82–84 incendios. Desde el 24/10/2026 el veredicto es el **fuego libre**: el porcentaje de frentes que nadie podía parar y a los que el motor llega a ±3 h (documento 09).

### Configuración de producción (la que usan la API y la alerta automática)

Es la configuración de la copia local, que corre la **v28** desde el 31/10/2026. El servidor de producción sigue en la **v20** hasta que Juan Carlos despliegue la versión nueva. La calibración de pesos p1 (apartado 6.1) se preparó sobre la v27 y no vale para la v28: habría que rehacerla.

- Modelos: AROME-France HD (1,5 km), ICON-EU (7 km), ECMWF IFS (9 km), ECMWF AIFS (modelo de IA del ECMWF) y GFS, más un escenario de rachas: **6 escenarios**.
- Viento de AROME HD en una rejilla de 4 km sobre la zona, en lugar de un solo punto.
- Sentinel-2 activado.
- Horizonte típico: 12 h en la alerta automática, 24 h por defecto en la línea de órdenes.

## 6. Historia de versiones

| Versión | Fecha | Qué añadió | Por qué |
|---|---|---|---|
| v19 | antes del 09/10/2026 | Motor original (Rothermel, Anderson 1983, MTT, 5 modelos, rachas, rejilla de viento, Sentinel-2) | Punto de partida medido en la fase 0 del banco |
| v20 | 10/10/2026 | Inicio robusto A0 | Un foco en una carretera quedaba encerrado entre barreras |
| v21 | 23/10/2026 | Viento ajustado al relieve con MicroMet (Liston y Elder 2006) | El viento de los modelos (1,5–9 km) no ve valles ni crestas |
| v22 | 23/10/2026 | WindNinja en lugar de MicroMet | Solver de conservación de masa, más físico |
| v23 | 23/10/2026 | Coherencia entre piezas: norte geográfico, interpolación entre sectores de viento, hora local con cambio de horario, rachas en la rejilla, viento observado | Revisión de las uniones del motor: cuatro fallos reales corregidos |
| v24 | 23/10/2026 | Viento efectivo | Rothermel crece con el viento elevado a 1,3–2,1: un viento racheado empuja más que su media |
| v25 | 23/10/2026 | Velocidad empírica en matorral | Rothermel se queda corto en matorral frente a 132 fuegos experimentales (factor mediano 0,29) |
| v26 | 25/10/2026 | Elipse con el viento en m/s | La relación largo/ancho de Anderson (1983) lleva el viento en m/s (Finney 1998); el motor se lo pasaba en mi/h: fuegos demasiado estrechos, flancos y cola demasiado lentos |
| v27 | 26/10/2026 | Pavesas: focos secundarios a favor del viento (K = 0,1) | Las carreras largas, sobre todo de noche, llegaban tarde o no llegaban: las pavesas saltan ríos y carreteras y adelantan el frente cientos de metros. Con camino libre, de noche y a más de 5 km, del 41 % al 68 % de frentes a tiempo |
| **v28** | 31/10/2026 | Estrategia regresiva: elipse ×2 con la misma cabeza, matorral solo hacia la cabeza, sin viento efectivo, y pavesas con la intensidad del frente que llega y solo con viento. Todo existía | La v27 quemaba en 24 h ×11,3 el perímetro final de EFFIS, y a todo el horizonte ×29,5. La literatura pone el fuego libre en 1,4–4 veces lo real. Con la v28, ×4,5 y ×17,1 (como FARSITE con las mismas entradas), a cambio de 5,8 puntos de camino libre |

Acierto en fuego libre por versión (Extremadura, 17 incendios, 6 escenarios): v20 58 %, v21 58 %, v22 57 %, v23 56 %, v24 62 %, v25 65 %, v26 62 %. Con los 53 incendios de la zona oeste añadidos (70 en total): v20 68 %, v24 70 %, v25 75 %, **v26 77 %**. La v26 gana sobre todo en la zona oeste (81 %) y en las primeras 24 h.

**La v27 se midió con otra medida**, que no es la misma que la de las cifras de la v20 a la v26 de arriba y no se puede comparar con ellas: 158 incendios (65 «de siempre» + 93 nuevos), fuego libre de las primeras 24 h, 6 escenarios, cada incendio pesa igual (documento 09 §7.2). Con ella, la v27 llega a ±3 h en el **91,4 %** de los focos con camino libre (118 incendios; +4,2 [+1,8, +7,1] sobre la v26, que daba el 87,2 %) y en el **78,4 %** con todos los frentes libres (intervalo del 90 %: 73,4–83,2 %; la v26, 76,8 %). La coincidencia de la extensión es **0,848** (la v26, 0,817). Solo se mide a menos de 1 km de los frentes libres: premia llegar a más y no ve lo quemado de más (09 §9).

**La v28** (31/10/2026; documento 09 §6.8) se midió con la misma regla y además con lo quemado de más. Frente a la v27 al mismo horizonte (27 h):
- **lo quemado en las primeras 24 h** baja de ×11,3 a ×4,5 el perímetro final de EFFIS (mediana por incendio);
- **la llegada a ±3 h** con todos los frentes libres queda en el 76,8 % (−1,2 [−3,4, +1,1]);
- **con camino libre**, en el 86,4 % (−5,8 [−8,9, −2,8]);
- **la extensión** pasa de 0,846 a 0,783;
- **en los 93 incendios nuevos**, la llegada sube +1,6.

A todo el horizonte, en los 82 de Extremadura, el tamaño final baja de ×29,5 a ×17,1 (FARSITE, con las mismas entradas, ×16,2).

### 6.1 Dos líneas de versiones: física y pesos (26/10/2026)

Desde el 26/10/2026 lo que corre tiene dos partes con versión propia:

| Línea | Qué es | Versiones |
|---|---|---|
| **Física** | Las ecuaciones y piezas del motor (esta tabla) | v20 … **v28**; las mejoras de la física seguirán como v29, v30… |
| **Pesos** | Multiplicadores con sentido físico dentro de la cadena (viento de día y de noche, humedad fina de día y de noche, humedad viva del matorral, R0 de pasto, matorral y arbolado, elipse y pendiente), calibrados con el fuego libre del banco **sobre una física concreta** | Ninguna adoptada. La primera será **p1** («pesos v1»), que se calibrará sobre la física adoptada en ese momento (hoy, la v28; la que se preparó sobre la v27 ya no vale) |

- Lo que corre se escribe **física + pesos**: `v28` (física sola, lo de hoy) o `v28+p1`. Va en la caché de la API y en cada resultado del banco.
- **Calibrar no toca la física.** Sin pesos, el motor da exactamente lo mismo que antes (comprobado el 26/10/2026 con la prueba de identidad del banco y con los pesos neutros, todos a 1).
- **Los pesos van atados a su física:** unos pesos calibrados sobre la v27 no se aplican a una v28; se recalibra y sale `p2`. Así una mejora física nunca queda tapada por unos pesos viejos.
- Se activan con `CENTINELA_PESOS=p1` (`motor/pesos/p1.json`). Detalle en `motor/pesos/LEEME.md` y `docs/calibracion_pesos.md`; la calibración, en el documento 10.

## 7. Cómo se ejecuta

**Línea de órdenes** (sin API ni visor):

```
venv/bin/python -m motor --lon -6.3648 --lat 39.8206 --t0 2026-08-01T11:38 --horas 12
venv/bin/python -m motor --version
```

Escribe `resumen.json` (entrada, configuración, superficie hora a hora), `isocronas.geojson`, `llegada_mediana.tif` (minutos, en coordenadas UTM huso 30N, EPSG:25830) y `probabilidad.tif` (0 a 1). Guía completa en `GUIA_CLI.md`.

**API y aplicaciones:** la alerta automática (`engine/centinela/auto.py`) lanza una simulación en cuanto aparece un foco nuevo de satélite o un grupo de avisos ciudadanos, y prepara la ficha para la primera dotación.

## Preguntas que suelen hacer

- **«¿Es inteligencia artificial?»** No. El motor es física: ecuaciones de combustión y transferencia de calor validadas con fuegos experimentales. La IA entra en dos sitios: uno de los cinco modelos meteorológicos (AIFS del ECMWF) es un modelo de IA, y está planificada una IA de corrección encima de la física, entrenada solo con fuego libre (documento 10).
- **«¿Por qué varios escenarios y no uno?»** Porque el error más grande viene de la meteorología. Seis escenarios (5 modelos meteorológicos + uno de rachas) dan una probabilidad honesta en lugar de una sola línea que parece segura.
- **«¿Cuánto tarda?»** Medido con la v25, con 8 núcleos, 6 escenarios y WindNinja sin caché, en 8 incendios de Extremadura: mediana de 28 s por simulación, máximo de 4 min 14 s en el incendio más grande del banco. Casi todo es WindNinja, que se puede precalcular (documento 09 §8). La v27 no se ha cronometrado en el banco; un ejemplo con la línea de órdenes (Casas de Millán, 12 h, con caché) tardó 14 s.
