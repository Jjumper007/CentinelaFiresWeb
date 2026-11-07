# 02 · Datos del territorio

**En una frase:** el terreno se describe con cuatro capas en la misma rejilla de 30 m: relieve, tipo de combustible, barreras (carreteras y ríos) y altura del arbolado. Se construyen una vez con datos abiertos europeos y españoles, y la de combustible se corrige parcela a parcela con el SIGPAC.

```mermaid
flowchart LR
    GLO["Copernicus GLO-30<br/>relieve 30 m"] --> DEM["dem30.tif"]
    WC["ESA WorldCover 2021<br/>10 m: árbol, matorral, hierba..."] --> F1
    CLC["CORINE Land Cover 2018<br/>tipo de cubierta"] --> F1
    OSMW["OSM: agua"] --> F1
    F1["fuel30.tif<br/>(v1: reglas WorldCover + CORINE)"] --> F2["fuel30_v2.tif<br/>frondosas bajo 750 m → matorral"]
    DEM --> F2
    SIG["SIGPAC (FEGA)<br/>uso y regadío por parcela"] --> F3["fuel30_v3.tif<br/>combustible de producción"]
    F2 --> F3
    COSC["COSc (DGT, Portugal)<br/>anual, 10 m"] --> FP["fuel30_v3_coscAAAA.tif<br/>(zona oeste, Portugal)"]
    F3 --> FP
    OSM["OpenStreetMap<br/>carreteras y ríos"] --> BAR["barrier30.tif<br/>% de velocidad que deja pasar"]
    POT["Potapov et al. 2021<br/>altura del arbolado"] --> ALT["altura30.tif"]
    EFFIS["EFFIS<br/>perímetros quemados"] --> MEM["memoria de incendios<br/>(en cada simulación)"]
    S2["Sentinel-2 L2A<br/>(en cada simulación)"] --> VERDE["cultivo verde en verano"]
```

## 1. La rejilla

- **Proyección:** ETRS89 / UTM huso 30N (EPSG:25830), celdas cuadradas de **30 m**. Una celda son 0,09 ha.
- **Orientación:** fila 0 al norte, columnas hacia el este. Los tiempos van en minutos desde el inicio (UTC).
- **Extremadura:** recuadro de longitud −7,70 a −4,50 y latitud 37,80 a 40,70.
- **Zona oeste** (ampliación del banco, 24/10/2026): longitud −9,60 a −2,40 y latitud 36,80 a 42,20, unos 21.400 × 20.700 celdas (443 millones). Está alineada con la de Extremadura: donde se solapan, las celdas coinciden exactamente.
- **Fuera del huso 30:** en Lisboa la escala cambia un 0,3 %. El norte de la cuadrícula no coincide con el norte geográfico, y el motor lo corrige con la convergencia de meridianos (documento 03, apartado 5).

Código: `engine/prep_static.py`. Es idempotente: si una capa ya existe, la salta.

## 2. Relieve

- **Fuente:** Copernicus GLO-30 (el modelo digital de superficie de Copernicus a 30 m, hecho con la misión TanDEM-X), mosaico de teselas pasado a la rejilla con interpolación bilineal y guardado en metros enteros (`dem30.tif`).
- **Qué se calcula con él:**
  - pendiente y orientación de cada celda (diferencias centradas, `fire.terrain`): tan² de la pendiente y azimut hacia donde sube;
  - el viento sobre el relieve con WindNinja (documento 05).
- **Límite conocido:** GLO-30 es un modelo de *superficie*: incluye la altura del arbolado y de los edificios. El MDT (modelo digital del terreno) del IGN (Instituto Geográfico Nacional, 5 m) o el LiDAR (escáner láser aéreo) del PNOA (Plan Nacional de Ortofotografía Aérea) darían el terreno desnudo. Está en la hoja de ruta (documento 10).

## 3. Combustible

### 3.1 Los modelos de combustible

El motor usa los **13 modelos de Anderson (1982)**, estándar del Servicio Forestal de EE. UU. y de BehavePlus/FARSITE, más uno propio (21) y cuatro clases sin combustible. Cada modelo es una lista de propiedades físicas del lecho de combustible:

| Código | Nombre en Centinela | Carga muerta 1 h / 10 h / 100 h (t/ha) | Carga viva (t/ha) | Altura del lecho (m) | Humedad de extinción |
|---|---|---|---|---|---|
| 1 | Pasto corto (rastrojo, pastizal) | 1,66 / 0 / 0 | 0 | 0,30 | 12 % |
| 2 | Pasto bajo arbolado abierto (dehesa) | 4,48 / 2,24 / 1,12 | 1,12 herbácea | 0,30 | 15 % |
| 3 | Pasto alto | 6,75 / 0 / 0 | 0 | 0,76 | 25 % |
| 4 | Matorral alto denso (jaral) | 11,2 / 9,0 / 4,5 | 11,2 leñosa | 1,83 | 20 % |
| 5 | Matorral bajo | 2,24 / 1,12 / 0 | 4,48 leñosa | 0,61 | 20 % |
| 6 | Matorral medio (retamar, brezal) | 3,36 / 5,6 / 4,5 | 0 | 0,76 | 25 % |
| 7 | Pinar con sotobosque | 2,53 / 4,2 / 3,4 | 0,83 leñosa | 0,76 | 40 % |
| 8 | Hojarasca compacta | 3,36 / 2,24 / 5,6 | 0 | 0,06 | 30 % |
| 9 | Hojarasca de frondosas (robledal, castañar) | 6,55 / 0,92 / 0,34 | 0 | 0,06 | 25 % |
| 10 | Bosque con sotobosque y restos | 6,75 / 4,48 / 11,2 | 4,48 leñosa | 0,30 | 25 % |
| 11–13 | Restos de corta ligeros, medios y pesados | (Anderson) | 0 | 0,30–0,91 | 15–25 % |
| 21 | Pasto disperso (olivar, viña, frutal; quemado reciente) | 0,67 / 0 / 0 | 0 | 0,18 | 12 % |
| 91–94 | Urbano, agua, roca o suelo, regadío o humedal | no arden | | | |

Las cifras originales están en toneladas por acre y pies (`fire.FM`). 1 t/acre = 2,24 t/ha y 1 pie = 0,3048 m. Superficie por volumen de las partículas: 1 h, de 1.500 a 3.500 ft⁻¹ según el modelo; 10 h, 109 ft⁻¹; 100 h, 30 ft⁻¹; vivas, 1.500 ft⁻¹.

### 3.2 Construcción del mapa (v1)

Se parte de **ESA WorldCover 2021** (10 m), pasado a 30 m con la clase más frecuente, que dice la *estructura* (árbol, matorral, hierba). **CORINE Land Cover 2018** dice el *tipo* de cubierta. La combinación de las dos da el modelo:

| WorldCover (estructura) | Modelo base |
|---|---|
| 10 árboles | 9 |
| 20 matorral | 6 |
| 30 pastizal / 40 cultivo | 1 |
| 50 urbano | 91 |
| 60 suelo desnudo o vegetación escasa | 21 |
| 70 nieve / 100 musgo | 93 |
| 80 agua | 92 |
| 90/95 humedal | 94 |

Sobre esa base, CORINE manda donde hay vegetación (extracto de `prep_static.py`, paso 6):

| CORINE 2018 | Hierba | Árboles | Matorral |
|---|---|---|---|
| 1xx artificial con vegetación | 21 | 21 | 21 |
| 211 secano | 1 | 2 | 6 |
| 212, 213 regadío, arrozal | 94 | 94 | 94 |
| 221–223 viña, frutal, olivar | 21 | 21 | 21 |
| 241–243 mosaicos agrícolas | 1 | 2 | 6 |
| 244 sistemas agroforestales (dehesa) | 2 | 2 | 6 |
| 311 bosque de frondosas | 2 | 9 | 6 |
| 312 bosque de coníferas | 2 | 7 | 7 |
| 313 bosque mixto | 2 | 10 | 6 |
| 321 pastizal natural | 1 | 1 | 6 |
| 322 landas y matorral | 6 | 6 | 6 |
| 323 vegetación esclerófila | 1 | 4 | 4 |
| 324 matorral boscoso de transición | 1 | 10 | 6 |
| 333 vegetación escasa | 21 | 21 | 21 |
| 334 zonas quemadas | 1 | 1 | 1 |
| 4xx humedales | 94 | | |
| 5xx agua, y agua de OSM | 92 | | |

### 3.3 Versión 2: encinares y alcornocales

En la v1, todo el bosque de frondosas con árboles era hojarasca (modelo 9), un combustible que arde muy despacio. Pero en Extremadura, por debajo de 750 m, las frondosas son encinar, alcornocal o eucalipto, con sotobosque de matorral. La regla: **modelo 9 en CORINE 311 por debajo de 750 m de altitud → modelo 6** (matorral medio). Por encima quedan como hojarasca (melojar, castañar). Mejoró Casas de Millán sin cambiar Pinofranqueado.

### 3.4 Versión 3: parcela a parcela con el SIGPAC (la de producción)

El SIGPAC (Sistema de Información Geográfica de Parcelas Agrícolas, del FEGA, el Fondo Español de Garantía Agraria) da el uso declarado de cada recinto y si es de regadío. Se descargan sus teselas vectoriales (zoom 14) y se pasan a la rejilla (`prep_sigpac.py`). Después, `prep_fuel_v3.py` solo cambia celdas que la v2 tiene como pasto, cultivo o sin vegetación cuando el SIGPAC dice otra cosa:

| Uso SIGPAC | Regadío | Secano |
|---|---|---|
| Tierra arable (TA) | 94 | 1 (cereal o rastrojo) |
| Huerta (TH), cítricos (CI) | 94 | 94 |
| Pastizal (PS) | 94 | 1 |
| Pasto arbolado (PA, dehesa), pasto arbustivo (PR) | 2 | 2 |
| Matorral (MT) | 6 | 6 |
| Forestal (FO) | 2 | 2 |
| Leñosos (olivar, viña, frutales, frutos secos y mezclas) | 94 | 21 |
| Edificaciones (ED), invernaderos (IV) | 91 | 91 |

Lo que la v2 ya tiene como matorral o bosque se respeta.

### 3.5 Portugal: la COSc del año anterior

En la zona oeste, para Portugal se usa la **COSc** (Carta de Ocupação do Solo Conjuntural, de la DGT, Direção-Geral do Território de Portugal; licencia CC BY 4.0): un mapa anual de 10 m que da la especie (montado de encina y alcornoque, eucalipto, pino marítimo...). Para cada incendio se usa la COSc del año anterior, de modo que el mapa describe la vegetación que había antes del fuego. Reglas principales (`herramientas/datos/combustible_cosc.py`):
- eucalipto → 6;
- pino marítimo y otras coníferas → 7;
- montado → 2 (6 si WorldCover ve matorral);
- matos → 6 (4 si CORINE dice esclerófila);
- frondosas bajo 750 m → 6, y por encima → 9.

La COSc de 2018 no separa la agricultura, así que ahí decide CORINE (regadío, leñosos, resto).

## 4. Barreras

Las carreteras y los ríos frenan el fuego. La capa `barrier30.tif` guarda en cada celda **qué porcentaje de la velocidad deja pasar** (100 = ninguna barrera). Sale de OpenStreetMap, rasterizado con todas las celdas que toca cada vía:

| Vía (OSM) | Deja pasar |
|---|---|
| Autopista, autovía y enlaces | 5 % |
| Carretera principal | 15 % |
| Secundaria | 30 % |
| Terciaria | 50 % |
| Sin clasificar, urbana | 70 % |
| Pista | 85 % |
| Servicio | 90 % |
| Río o canal | 10 % |

Si se cruzan dos, manda la más restrictiva. El núcleo multiplica la velocidad de la celda por ese porcentaje. Una carretera **no es un muro**: se cruza despacio, como en la realidad, cuando el fuego tiene viento o pendiente a favor.

**Galicia en la zona oeste (25/10/2026).** La rejilla oeste se construyó sin el extracto de OpenStreetMap de Galicia, así que en Ourense y Pontevedra no había carreteras ni ríos. `herramientas/datos/osm_galicia.py` los añade con las mismas reglas de la tabla, en ficheros nuevos para que las pasadas ya hechas no cambien:
- `barrier30_b.tif`: en la franja norte, las celdas con barrera pasan de 1,48 a 2,36 millones;
- `fuel30_v2b.tif`: los embalses como agua (combustible 92), que es la entrada del `fuel30_v3b.tif`.

Los usan solo los incendios de la ampliación del banco (`nuevo_pt2` y `nuevo_es2`). El fichero de barreras se elige con `sim.BARRIER_FILE` (variable `CENTINELA_BARRERAS`; por defecto, `barrier30.tif`).

**Cortafuegos (30/10/2026, medido y no adoptado; apagado).** La capa de barreras no tenía cortafuegos: en OpenStreetMap llevan otra etiqueta (`man_made=cutline`).
- **Cómo estaban hasta ahora:** los que además son pista frenaban como una pista (dejan pasar el 85 %); los demás, nada.
  - En el recuadro de Extremadura: 1.222 líneas y 1.589 km sin pista.
  - En el resto de la zona oeste: 9.257 líneas y 9.706 km sin pista.
- **Lo que hay ahora:** `herramientas/datos/cortafuegos_osm.py` saca 13.337 líneas de todos los extractos de OpenStreetMap a `data/osm/cortafuegos.geojson`. Con `CENTINELA_CORTAFUEGOS=N`, las celdas que cruzan dejan pasar como mucho el N % de la velocidad. El valor en prueba es 20: entre una carretera principal y una secundaria.
  - Un cortafuegos de 20–30 m no es un muro: con viento y pavesas se cruza.
  - El 20 % es una estimación.
- **Medido el 30/10/2026: no se adopta** (`tests/ascuas/banco/informes/ronda1_suaves_veredicto.md`; documento 10 §3).
  - En el fuego libre de las primeras 24 h (158 incendios, 6 escenarios) no cambia nada medible: llegada −0,02 [−0,04, 0,00] y los 65 de siempre 0,00, frente a la v27 al mismo horizonte. El −0,44 y el −1,03 que se dieron el 30/10 eran el horizonte de la v27 de referencia, no los cortafuegos (corregido el 31/10; `tests/ascuas/banco/informes/ronda2_piezas_veredicto.md`, nota de método).
  - En Robledo apenas cambia (−0,2 %).
  - Con un porcentaje fijo el cortafuegos solo frena. Que pare según su anchura y la llama del frente (la regla de Byram que propone Juan Carlos) queda para después del martes.
- **Lo que falta:**
  - los cortafuegos que no están en OpenStreetMap: se pedirá la capa oficial del INFOEX y, sin ella, se detectarán con Sentinel-2;
  - las franjas estrechas que el mapa de combustible deja como pasto (`PENDIENTE.md`).

## 5. Memoria de incendios

En cada simulación, las celdas dentro de un perímetro de EFFIS (sistema europeo de información de incendios forestales, que publica los perímetros quemados) de los **3 años anteriores** (hasta el día antes del inicio) pasan a combustible 21, pasto disperso (`sim.burned_recently`). El propio incendio que se está midiendo en el banco se excluye.

**Por edad (30/10/2026, medido y no adoptado; apagado).** Con `CENTINELA_MEMORIA=edad`, la edad sale de la fecha de cada perímetro (`FIREDATE`):
- menos de 6 meses: no arde (93; no queda nada que quemar, y así hace de barrera);
- de 6 meses a 2 años: pasto disperso, lo que rebrota la primera primavera;
- de 2 a 3 años: matorral bajo (5) donde había matorral o arbolado; donde había pasto, el combustible original.

El motivo: con la regla de la v27, un quemado de hace dos meses (Pinofranqueado, 18/08/2026, junto a Robledo) no frenaba el fuego.

**Medido el 30/10/2026: no se adopta** (`tests/ascuas/banco/informes/ronda1_suaves_veredicto.md`; documento 10 §3).
- En el fuego libre de las primeras 24 h (158 incendios, 6 escenarios), la llegada cambia −0,22 puntos [−0,60, +0,11].
- La extensión baja 0,28 [−0,57, −0,04], y los nuevos de Portugal, el grupo con la nota más baja, pasan del 68,41 % al 68,07 %.
- En Robledo apenas cambia (−3 %): el fuego rodea lo recién quemado por el jaral.

## 6. Satélite en el momento: Sentinel-2

En cada simulación, en un hilo aparte mientras llega la meteorología (`motor/s2.py`):
- **Fuente:** Sentinel-2 L2A (el producto de Sentinel-2 con corrección atmosférica, que da la reflectancia a ras de suelo) en el catálogo abierto de Earth Search (AWS Open Data). Solo escenas que ya estarían publicadas al empezar el fuego, como mínimo 12 h antes.
- **Escenas:** la más reciente despejada de los últimos 45 días. Los huecos de nubes se rellenan con escenas anteriores usando la clasificación de escena (SCL), hasta tener el 85 % de la zona válida o agotar 40 s.
- **Índices:** NDVI (índice de verdor de la vegetación) y NDMI (índice de humedad de la vegetación), con las bandas B04 (rojo), B8A (infrarrojo cercano) y B11 (infrarrojo de onda corta):

$$\mathrm{NDVI}=\frac{B8A-B04}{B8A+B04}\qquad \mathrm{NDMI}=\frac{B8A-B11}{B8A+B11}$$

- **Qué cambia en el cálculo:** en verano (junio a octubre), el pasto agrícola (modelos 1 y 3 en CORINE agrícola) con NDVI ≥ 0,55 pasa a 94: un cultivo regado o un prado que sigue verde no arde como rastrojo.
- **Qué no cambia (todavía):** repartir la humedad viva celda a celda con el NDMI no mejoró los incendios de 2026. Se calcula y se enseña, pero queda fuera del cálculo (`S2_HUMEDAD_EN_CALCULO = False`).

## 7. Altura del arbolado

- **Fuente:** Potapov y otros (2021), *Global Forest Canopy Height 2019* (Universidad de Maryland, con el láser espacial GEDI de la NASA y las imágenes Landsat, ~30 m, licencia CC BY). Se pasa a la rejilla con la media de las celdas (`altura30.tif`).
- **Uso:** solo el **indicador de copas** de la ficha (dónde podría pasar el fuego a las copas) y el modelo de referencia ELMFIRE en el banco. La propagación de Centinela no la usa: el paso a copas está en prueba (documento 07).
- **Comprobación:** el mapa de la zona oeste coincide con el de Extremadura en el 97 % de las celdas que comparten, y en el 100 % con 1 m de diferencia como mucho.

## Preguntas que suelen hacer

- **«¿Qué precisión tiene el mapa de combustible?»** Es el punto más débil de cualquier modelo de incendios. El nuestro combina tres fuentes oficiales y se corrige parcela a parcela con el SIGPAC. No tiene validación de campo propia. Se valida indirectamente con el banco: si el combustible estuviera mal, la forma y la llegada saldrían mal. En la hoja de ruta: altura del matorral con LiDAR del PNOA y combustible fino.
- **«¿Por qué 30 m?»** Es la resolución de los datos de partida (GLO-30, CORINE), del sensor de satélite VIIRS con cuyos focos de calor se valida (375 m) y de la tradición de FARSITE/FlamMap. Permite simular 50 × 50 km en segundos. Una segunda pasada a 10 m en la zona del frente está en la hoja de ruta.
- **«¿Los datos son libres?»** Sí: Copernicus (GLO-30, WorldCover, CORINE, Sentinel-2), OpenStreetMap (licencia ODbL, *Open Database License*: libre con atribución), SIGPAC (FEGA), COSc (CC BY 4.0), EFFIS y Potapov (CC BY). Para un uso comercial hay que revisar las condiciones de cada uno, sobre todo la atribución de OSM.
