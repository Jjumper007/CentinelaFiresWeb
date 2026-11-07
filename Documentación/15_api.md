# 15 · La API: guía para desarrollar las aplicaciones

**En una frase:** la API de Centinela es un servidor HTTP con respuestas en JSON (FastAPI, puerto 8120). Con ella una aplicación web puede simular un incendio y consultar el resultado punto a punto, y también leer los focos de los satélites, recibir avisos con foto, gestionar alertas y pedir capas del territorio.

Este documento es para quien va a construir la interfaz: qué hay, cómo se llama y qué devuelve. Las cifras y los ejemplos son reales, del servidor de pruebas, a 30/10/2026. Código: `api/main.py`. Para conectarse a la API desde otro ordenador, ver el documento 16 (servidor de pruebas).

```mermaid
flowchart LR
    APP["Aplicación web<br/>(consola, tableta, móvil)"] -->|HTTP + JSON| API["API Centinela<br/>:8120"]
    API --> MOTOR["Motor de propagación<br/>(motor/)"]
    API --> SAT["Satélites<br/>FIRMS · Meteosat · Sentinel-3"]
    API --> AV["Avisos y alertas<br/>(base de datos local)"]
    API --> TER["Territorio<br/>lugar · vías · capas · relieve 3D"]
    MOTOR --> OM["Open-Meteo<br/>(con cupo)"]
```

## 1. Lo básico

| | |
|---|---|
| **Dirección** | `http://<servidor>:8120`. En el propio equipo, `http://127.0.0.1:8120`; desde otro ordenador de la red, la IP del equipo (documento 16) |
| **Documentación interactiva** | `http://<servidor>:8120/api/docs` (Swagger): lista todos los puntos de acceso y permite probarlos desde el navegador |
| **Formato** | JSON en UTF-8, salvo imágenes (PNG/JPEG), KML y el texto de las órbitas. Las geometrías van en **GeoJSON, en WGS84** (longitud, latitud) |
| **Horas** | Siempre en **UTC**, en ISO 8601 con `Z` (`2026-08-01T11:38:00Z`). La interfaz las pasa a hora local. Algunos textos ya preparados (`hora_peor`, `ficha.inicio_local`) van en hora de Madrid |
| **Coordenadas** | `lat` y `lon` en grados decimales. Los puntos de acceso que reciben un punto lo piden así: `?lat=39.82&lon=-6.36` |
| **Zona cubierta** | Las simulaciones de la API se limitan a Extremadura y alrededores: longitud −7,6 a −4,6 y latitud 37,9 a 40,6. Los avisos y la descripción de lugares, a la península (latitud 35–44, longitud −10–0) |
| **Modo demostración** | Activo siempre en pruebas (`GET /api/modo` → `{"demo": true}`). Los avisos ciudadanos van como prueba, no dan alertas reales, y la IA externa de fotos está apagada |
| **Autenticación** | Ninguna para leer ni para lo que es de prueba. Para cerrar o reabrir alertas reales, o corregir avisos reales, hace falta la clave de operador (cabecera `x-clave-operador`), que solo existe en producción |
| **CORS** | En el servidor de pruebas, abierto a cualquier origen (`CENTINELA_CORS=*`), para que una app en desarrollo servida desde otro puerto u otro equipo pueda llamar a la API. En producción está cerrado |

### Errores

Los errores devuelven un código HTTP y un JSON `{"detail": "texto en español para enseñar al usuario"}`:

| Código | Cuándo |
|---|---|
| 400 | Parámetros que faltan o no valen (punto fuera de la zona, perímetro no válido…) |
| 403 | Hace falta la clave de operador |
| 404 | No existe (simulación, aviso, alerta, imagen) |
| 409 | La acción no cabe en el estado actual (reabrir una alerta que no está cerrada, mandar un simulacro sin haberlo iniciado) |
| 413 | Foto de más de 10 MB |
| 429 | Demasiadas peticiones: hay que esperar (límites en el apartado 1.1) |
| 503 | Un servicio externo no responde (Open-Meteo, IGN) o falta un dato que se calcula aparte (riesgo FWI). Se puede reintentar más tarde |

### 1.1 Límites por dirección IP

| Qué | Límite |
|---|---|
| Simular (`POST /api/simular`) | 12 cada 10 min |
| Avisos (`POST /api/reportes`) y fotos tardías | 12 cada 10 min |
| Simulacros de alerta | 6 cada 10 min |
| IA de humo | 30 cada 10 min |
| Lugar, visual del relieve | 120 cada 10 min |

En el servidor de pruebas todos los ordenadores de la red llegan a la API con la misma IP (la del equipo que la sirve), así que **los límites se comparten entre todos**. Además, cada simulación nueva gasta cupo de Open-Meteo: conviene reutilizar resultados (apartado 3.3).

## 2. Mapa de la API

| Grupo | Punto de acceso | Para qué |
|---|---|---|
| **Sistema** | `GET /api/health` · `GET /api/ping` | ¿Responde el servidor? |
| | `GET /api/estado` | Estado de satélites, relieve, IA de humo, respuesta automática y disco |
| | `GET /api/modo` | ¿Demostración? |
| **Simulación** | `POST /api/simular` | Simula un incendio (apartado 3) |
| | `POST /api/simular` con `observado` | La misma simulación, recalculada con un frente observado (apartado 3.6) |
| | `GET /api/simulacion/{key}` | Una simulación ya hecha |
| | `GET /api/simulacion/{key}/punto` | Cuándo llega el fuego a un punto |
| | `GET /api/simulacion/{key}/rejilla` | La rejilla de tiempos entera, para consultar puntos sin conexión |
| | `GET /api/simulacion/{key}/prob.png` · `/llama.png` | Mapas de probabilidad y de longitud de llama |
| | `GET /api/simulacion/{key}/edificios` · `/copas` | Edificios alcanzables y paso a copas (GeoJSON) |
| | `GET /api/simulacion/{key}/s2` | Imagen Sentinel-2 en color real, antes o después |
| | `GET /api/simulacion/{key}/kml` | Todo en KML (Google Earth, Avenza) |
| | `GET /api/simulacion/{key}/vigente` | ¿Hay una versión más reciente de esta simulación? |
| **Satélites** | `GET /api/focos` | Focos de calor de VIIRS, MODIS y Sentinel-3 |
| | `GET /api/meteosat` | Calor de Meteosat cada 10 min |
| | `GET /api/frentes` | Lo quemado y los frentes activos que ve el satélite alrededor de un punto |
| | `GET /api/satelites/tle` | Órbitas, para la cuenta atrás de las pasadas |
| **Riesgo** | `GET /api/riesgo` · `GET /api/riesgo/capa/{name}` | Peligro meteorológico (FWI) a 10 días |
| **Avisos ciudadanos** | `POST /api/reportes` | Aviso con foto, posición y rumbo |
| | `POST /api/reportes/{id}/foto` | La foto de un aviso que salió sin ella |
| | `POST /api/reportes/{id}/base` | Marcar la base del humo en la foto |
| | `GET /api/reportes/{id}/foto` · `/relieve.jpg` · `/humo.jpg` | Las imágenes del aviso |
| | `POST /api/ia/humo` | Buscar humo en una foto (IA local) |
| | `GET /api/visual` | Dónde corta el relieve la visual de la cámara |
| | `GET /api/zona` | Qué pasa alrededor de una persona: peligro, focos, avisos |
| **Incidentes y alertas** | `GET /api/incidentes` | Incidentes (satélite y avisos agrupados) |
| | `GET /api/alertas` | Alertas con simulación |
| | `POST /api/alertas/simulacro` | Ensayo del circuito con un foco ficticio |
| | `POST /api/alertas/{id}/cerrar` · `/reabrir` | Cerrar o reabrir una alerta |
| **Territorio** | `GET /api/lugar` | Cómo decir por radio dónde está un punto |
| | `GET /api/vias` · `GET /api/capa/{name}` | Carreteras y capas de OpenStreetMap |
| | `GET /api/combustibles` | Nombres de los modelos de combustible |
| | `GET /api/terreno/{z}/{x}/{y}.png` | Teselas de relieve para el 3D |
| **Simulacro compartido** | `GET` · `POST /api/simulacro/v3` | Reloj común de un ejercicio en varias pantallas |
| **Banco y documentación** | `GET /api/motor/eficiencia` | Lo que acierta cada versión del motor |
| | `GET /documentacion` | Esta documentación en HTML |
| **Apps actuales** | `/v3/`, `/consola/`, `/bombero/`, `/ciudadano/`, `/ficha/` | Las aplicaciones que ya existen, servidas por la misma API |

## 3. Simular un incendio

### 3.1 La petición

`POST /api/simular` con un JSON. Lo mínimo es un punto: sin hora simula desde ahora y con 12 h de horizonte.

```bash
curl -X POST http://127.0.0.1:8120/api/simular \
  -H 'Content-Type: application/json' \
  -d '{"lat": 39.8206, "lon": -6.3648, "hora": "2026-08-01T11:38:00Z", "horas": 12}'
```

```js
const r = await fetch(`${API}/api/simular`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ lat: 39.8206, lon: -6.3648, hora: '2026-08-01T11:38:00Z', horas: 12 }),
  signal: AbortSignal.timeout(300_000),        // puede tardar minutos: no cortar a los 30 s
});
if (!r.ok) throw new Error((await r.json()).detail);
const sim = await r.json();
```

| Campo | Tipo | Por defecto | Qué es |
|---|---|---|---|
| `lat`, `lon` | número | obligatorios | Punto de inicio (sin `incendio`) |
| `hora` | texto ISO (UTC) | ahora | Hora de inicio. Una fecha pasada simula con la previsión archivada de ese día |
| `horas` | entero 1–48 | 12 | Horizonte |
| `modelos` | lista | `["arome_hd","icon_eu","ifs","aifs","gfs"]` | Modelos meteorológicos, uno por escenario (documento 03). Valen también `arome`, `ukmo` y `arpege` |
| `viento_rejilla` | sí/no | `true` | Viento de AROME HD en una rejilla de 4 km alrededor del fuego |
| `sentinel2` | sí/no | `true` | Sentinel-2: los cultivos que siguen verdes en verano no arden. Tarda algo más |
| `viento_obs` | objeto | — | Viento observado en el sitio: `{"desde": 270, "kmh": 25, "hora": "…Z"}` (dirección de donde viene, en grados). Manda desde esa hora y desactiva la rejilla |
| `incendio` | objeto | — | Incendio en marcha en lugar de un punto: `{"quemado": <GeoJSON Polygon>, "activos": <GeoJSON>, "origen": "perimetro" \| "satelite"}`. Lo quemado tiene que estar entre 0,3 y 60.000 ha |
| `radio_inicio_m` | número 0–400 | 0 | Radio del inicio (la huella del píxel del satélite) |
| `simulacro` | sí/no | `false` | Marca la simulación como simulacro |
| `refresco` | sí/no | `false` | Fuerza un cálculo nuevo aunque haya uno igual (como mucho uno por hora). No usarlo en pruebas |
| `observado` | objeto | — | **Recálculo con un frente observado** (01/11/2026, apartado 3.6): `{"quemado": <GeoJSON>, "hora": "…Z", "activos": <GeoJSON>, "frente": [[lon, lat], …], "origen": "dron"}`. Con él, la petición es la misma simulación (mismo punto, `hora` y `horas`) corregida con lo que se vio a esa hora |
| `previa` | texto | — | Con `observado`: la clave de la simulación que se corrige, para que lo observado conserve la hora de llegada que ya tenía y para el antes y el después |

### 3.2 Cuánto tarda

- **La primera vez en una zona**, de 1 a 3 minutos: descarga la meteorología, calcula el viento sobre el relieve con WindNinja y la ficha. Ejemplo medido: Badajoz, 12 h y 6 escenarios, 61 s.
- **Una simulación ya hecha** con los mismos datos vuelve al momento (apartado 3.3).
- **El servidor hace como mucho 2 simulaciones a la vez.** La tercera espera a que termine una.
- La petición es **síncrona**: la respuesta llega cuando acaba. Hay que poner un tiempo máximo de espera de 5 minutos y enseñar al usuario que se está calculando.

### 3.3 La clave y la caché

Cada simulación tiene una **clave** (`key`, 16 caracteres) que sale de los datos de entrada: versión del motor, huella de toda su configuración (`sim.configuracion_sha1()`, desde el 30/10/2026: si cambia cualquier variable `CENTINELA_*`, la simulación se vuelve a calcular en vez de servir la guardada), punto (redondeado a 4 decimales), hora (redondeada a la hora), horizonte, modelos y opciones. Si se repite la misma petición, se devuelve el resultado guardado, sin calcular ni gastar cupo. Con la clave se piden después las capas y las consultas de los apartados 4 y 5.

### 3.4 La respuesta

Un JSON de unos 90 kB. Los campos principales:

| Campo | Qué es |
|---|---|
| `key`, `t0`, `horas`, `lat`, `lon` | Identificación: clave, inicio (UTC), horizonte y punto |
| `segundos` | Lo que tardó el cálculo |
| `miembros` | Los escenarios (uno por modelo, más rachas). Cada uno, con su serie horaria: `wind` (km/h), `dir` (grados, de donde viene), `T` (°C), `RH` (%), `G` (racha), `m1`, `m10`, `m100` (humedad del combustible muerto, %) y `label` (nombre del modelo) |
| `isocronas` | GeoJSON: lo alcanzado a 1, 2, 3, 6, 12… h por la mayoría de los escenarios (`properties.h`, `properties.area_ha`) |
| `isocronas_h` | Lo mismo, hora a hora |
| `envolvente` | GeoJSON: lo que alcanza al menos un escenario (el peor caso) al final |
| `prob_png`, `prob_bounds` | Mapa de probabilidad (PNG transparente) y sus 4 esquinas `[lon, lat]`: arriba izquierda, arriba derecha, abajo derecha, abajo izquierda. Es el orden que pide una fuente de imagen de MapLibre o Leaflet |
| `llama_png`, `llama_bounds` | Igual, con la longitud de llama |
| `area` | Superficie hora a hora: `ha_med` (mediana de los escenarios), `ha_min` y `ha_max` |
| `direccion` | Hacia dónde va la cabeza en las primeras 3 h: `az` (grados), `txt` (`"SE"`), `dist_max_km` |
| `ros_cabeza_m_min` | Velocidad de la cabeza (m/min) |
| `ataque` | Fracción del perímetro según la llama: `directo` (< 1,2 m), `mecanico`, `indirecto`, `sin_capacidad` (≥ 3,4 m) y `llama_max` |
| `nucleos` | Pueblos alcanzables: `name`, `eta_h` (horas en la mediana), `prob` |
| `carreteras` | Carreteras cortadas: `via`, `nombre`, `eta_h` |
| `edificios` | Resumen de edificios del Catastro alcanzables (número, viviendas, por hora) |
| `copas` | Hectáreas con posible paso a copas |
| `combustible_foco`, `humedad_viva`, `humedad_fina` | Datos del punto de inicio |
| `ficha` | La ficha operativa completa, ya redactada (apartado 3.5) |

### 3.5 La ficha

`ficha` lleva todo lo que necesita un mando, ya calculado y redactado en español. Es lo que enseña la tableta.

| Campo | Qué lleva |
|---|---|
| `punto` | Coordenadas (grados, minutos y UTM), municipio, paraje, relieve, combustible, acceso por pista y por asfalto |
| `meteo` | Tiempo ahora y hora a hora, rachas, humedad mínima, discrepancia entre modelos y un `resumen` en texto |
| `comportamiento` | Velocidad y llama de cabeza y flancos, capacidad de extinción, probabilidad de ignición, alcance de pavesas, peor hora y ventana de ataque directo |
| `amenazas` | Núcleos, puntos vulnerables, tendidos eléctricos, ferrocarril, conducciones y carreteras |
| `recursos` | Agua para helicópteros y anfibios, hidrantes, parques de bomberos, helipuertos |
| `seguridad` | Zonas de seguridad candidatas (con GeoJSON) y rutas |
| `humo` | Hacia dónde va el humo, vías y pueblos afectados y zona prevista (GeoJSON) |
| `sol` | Salida y puesta de sol (cuándo dejan de volar los medios aéreos) |
| `alertas` | Avisos destacados (`nivel`, `txt`) |
| `esencial` | Las 4 o 5 frases clave |
| `mensaje` | Todo en un texto para mandar por mensajería |

Si una parte falla (por ejemplo, Sentinel-2 no responde), esa parte lleva `error` con la explicación y el resto sale igual.

### 3.6 Recalcular con un frente observado

**Desde el 01/11/2026.** Cuando se sabe dónde está el fuego de verdad en una hora t de una simulación en marcha (un dron, una pasada del satélite, un perímetro dibujado), la misma petición de `/api/simular` con `observado` devuelve la simulación recalculada: lo observado hasta t queda como quemado, lo simulado fuera se descarta y el fuego sigue desde ese borde con la meteorología que ya tenía (documento 07, apartado 3.1). No gasta cupo de Open-Meteo.

```js
const r = await fetch(`${API}/api/simular`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    lat: sim.lat, lon: sim.lon, hora: sim.t0, horas: sim.horas, simulacro: true,   // la simulación que se corrige, tal cual
    previa: sim.key,
    observado: { quemado: perimetroGeoJSON, activos: frentesGeoJSON, hora: '2026-08-01T15:20:00Z', origen: 'dron' },
  }) });
```

| Campo de `observado` | Qué es |
|---|---|
| `quemado` | GeoJSON (lon, lat) de lo que ha ardido: `Polygon`, `MultiPolygon`, `Feature` o `FeatureCollection`. Entre 0,3 y 60.000 ha |
| `hora` | Cuándo se vio (ISO, UTC). Tiene que caer dentro de la simulación: después de `hora` y antes de `hora` + `horas`; si no, `400`, y hay que pedir una simulación nueva (con `incendio`) |
| `activos` | Opcional: GeoJSON de los frentes activos vistos. Entonces arde solo el borde a menos de 500 m de ellos |
| `frente` | Opcional: `[[lon, lat], …]`, puntos del frente visto (lo mismo, con puntos) |
| `origen` | `dron`, `satelite`, `perimetro` o un texto corto: sale en la ficha |

**La respuesta** es la de siempre (apartado 3.4), con la misma `t0` y el mismo horizonte, más:
- `recalculo`: `hora` y `minuto` del frente, `origen`, `ha_observado`, `ha_descartado` (lo que la simulación anterior quemaba fuera del frente a esa hora), `ha_previo_t`, `previa`, `antes` (`ha_t` a la hora del frente según la rejilla de la simulación anterior, `ha_fin` al final) y `despues` (`ha_fin`); las cifras finales son la mediana de los escenarios;
- `inicio`: lo observado como lo quemado de partida (`quemado`, `activos`, `hora`, `ha`, `recalculo: true`), igual que en un incendio en marcha, para pintarlo;
- `nota_inicio`: la frase para la ficha.

La rejilla (`/api/simulacion/{key}/rejilla`) y las isócronas llevan, dentro de lo observado, la hora que ya tenía (acotada a t) y, fuera, nunca antes de t. La clave cambia con el perímetro, la hora y `previa`: repetir la misma petición sale de la caché.

**Ejemplo medido** (Cáceres 2025, 15/08/2025, meteorología en caché, sin Sentinel-2): la simulación desde el punto tardó 59 s; el recálculo con lo que el satélite había visto a las 14:18 UTC (303 ha, frente a 4.114 ha que daba la rejilla a esa hora), 46 s; a las 24 h, de 13.935 a 11.472 ha. La misma petición repetida, 0,2 s.

## 4. Consultar una simulación

Con la `key` de la respuesta de `/api/simular`:

- **`GET /api/simulacion/{key}`**: la simulación entera otra vez (el mismo JSON).
- **`GET /api/simulacion/{key}/punto?lat=…&lon=…`**: cuándo llega el fuego a menos de 60 m de un punto.
  - Devuelve `llega`, `mediana_min` y `hora_mediana` (el escenario mediano), `peor_min` y `hora_peor` (el peor), `prob_pct` y `llama_m`.
  - Si no llega: `dist_fuego_m` y `hora_cerca`, lo más cerca que se queda.
  - Lleva siempre `txt`, una frase lista para enseñar.
- **`GET /api/simulacion/{key}/rejilla`**: la rejilla de tiempos completa, para consultar cualquier punto en el dispositivo, también sin cobertura.
  - Es un PNG sin pérdida en base64 (`png`), con la georreferencia `geo` = [x0, y0, tamaño x, tamaño y], en UTM 30N (EPSG:25830).
  - **Mitad de arriba:** minutos del peor escenario (R·256 + G; 32767 = no llega) y probabilidad en % (B).
  - **Mitad de abajo:** minutos de la mediana (R·256 + G) y llama en decímetros (B; 255 = sin dato).
- **`GET /api/simulacion/{key}/prob.png`** y **`/llama.png`**: las imágenes, que se colocan con `prob_bounds` y `llama_bounds`.
- **`GET /api/simulacion/{key}/edificios`**: GeoJSON de puntos.
  - `t` y `tp`: minutos en la mediana y en el peor escenario.
  - `p`: probabilidad.
  - `u`: uso.
  - `v`: viviendas.
- **`GET /api/simulacion/{key}/copas`**: GeoJSON de las zonas donde el fuego puede pasar a copas.
- **`GET /api/simulacion/{key}/s2`**: la última imagen despejada de Sentinel-2 antes del inicio (con `?despues=1`, la primera después). Devuelve su `url` y sus esquinas. Tarda unos segundos la primera vez.
- **`GET /api/simulacion/{key}/kml?n=Nombre`**: descarga en KML.
- **`GET /api/simulacion/{key}/vigente`**: si la alerta de esta simulación se ha recalculado después, con una pasada nueva del satélite, devuelve la clave nueva (`nueva: true`).

## 5. Satélites

### 5.1 Focos de calor: `GET /api/focos?horas=48`

Hasta 168 h. Los datos de VIIRS (Suomi NPP, NOAA-20, NOAA-21), MODIS y Sentinel-3, casi en tiempo real.

```json
{ "n": 72,
  "focos": [ { "lat": 37.92625, "lon": -6.69151, "t": "2026-10-30T01:56:00Z", "sensor": "VIIRS NOAA-20",
               "frp": 0.77, "conf": "nominal", "dn": "N", "scan": "0.47", "track": "0.47" } ],
  "estado": { "ok": true, "hace_min": 0, "sensores": 4, "fallos": [] },
  "estado_s3": { "ok": false, "hace_min": null } }
```

- `frp`: potencia radiativa del fuego, en MW.
- `dn`: `D` si es de día y `N` si es de noche.
- `scan` y `track`: tamaño del píxel en km.
- `estado` dice si la descarga va bien y cuándo fue la última. Si falla, la interfaz lo enseña: no es lo mismo «no hay focos» que «no sabemos».

### 5.2 Otros puntos de acceso

- **`GET /api/meteosat?horas=24`**: calor de Meteosat de tercera generación, cada 10 min, con píxel de unos 2 km.
  - `focos` trae los puntos calientes fijos marcados (industria, termosolares).
  - `grupos` trae las detecciones agrupadas por sitio, sin los fijos.
  - Es alerta temprana: no basta por sí solo para abrir una alerta.
- **`GET /api/frentes?lat=…&lon=…&horas=72&radio_km=30`**: lo quemado y los frentes activos que ve el satélite alrededor de un punto, en GeoJSON. Se puede mandar tal cual como `incendio` a `/api/simular` para recalcular desde el fuego de ahora.
- **`GET /api/satelites/tle`**: elementos orbitales (texto TLE) de 12 satélites (VIIRS, MODIS, Sentinel-2 y 3, Landsat), para calcular en el navegador cuándo pasa el siguiente. Se renuevan solos una vez al día.

## 6. Riesgo meteorológico

- **`GET /api/riesgo`**: el índice FWI por municipio y por punto de una rejilla, hoy y en los próximos días (modelos IFS y AIFS).
- **`GET /api/riesgo/capa/{name}`**: sus mapas en PNG.
- **Requisito:** lo prepara una tarea aparte (`engine/risk_daily.py`, dos veces al día en producción). En el servidor de pruebas solo existe si se ha ejecutado esa tarea. Sin ella, la respuesta es **503**.

## 7. Avisos ciudadanos

Es el circuito de la app de vecinos: una foto del humo con la posición y el rumbo de la cámara. Con varios avisos, el servidor triangula dónde está el fuego.

### 7.1 Mandar un aviso: `POST /api/reportes`

Formulario `multipart/form-data`:

| Campo | Qué es |
|---|---|
| `lat`, `lon` | Posición del móvil (obligatorios) |
| `precision` | Precisión del GPS, en metros |
| `rumbo`, `inclinacion` | Hacia dónde apuntaba la cámara (grados) |
| `tipo` | `humo` (por defecto), `llamas`… |
| `texto` | Comentario (hasta 500 caracteres) |
| `foto` | Imagen (hasta 10 MB) |
| `hora_dispositivo`, `hora_envio` | Hora de la foto y del envío, del reloj del móvil |
| `aviso_id` | Identificador que pone el móvil. Si se repite el envío por mala cobertura, no se duplica |
| `foto_pendiente` | `1` si la foto se manda después (apartado 7.2) |
| `prueba` | `1` para marcarlo como prueba (en demostración lo son todos) |

Respuesta: `id` del aviso, `estado`, `comprobaciones`, `posicion` estimada y `mensaje` para el usuario («Recibido. Si ves llamas cerca o peligro, llama al 112.»).

### 7.2 Otros puntos de acceso

- **`POST /api/reportes/{id}/foto`** (formulario: `clave`, `foto`): la foto de un aviso que salió sin ella. La `clave` llega en la respuesta del aviso.
- **`POST /api/reportes/{id}/base`** (`{"px": 0.42, "py": 0.61}`, de 0 a 1 desde arriba a la izquierda): marca dónde sale el humo del suelo y recalcula la posición. En los avisos de prueba no pide clave.
- **`GET /api/reportes/{id}/foto`**, **`/relieve.jpg`** (horizonte detectado y cumbres) y **`/humo.jpg`** (lo que ve la IA): las imágenes del aviso.
- **`POST /api/ia/humo`** (formulario: `foto`): IA local de humo (Pyronear YOLO11s). Busca el humo y lo enmarca. La foto se analiza en memoria y no se guarda.
- **`GET /api/visual?lat=…&lon=…&rumbo=…&inclinacion=…`**: dónde corta el relieve la visual de la cámara. Si el relieve tapa la visual, devuelve `error` y `solo_direccion: true`.
- **`GET /api/zona?lat=…&lon=…`**: todo lo que necesita la app de una persona en su posición:
  - municipio y peligro FWI de hoy y de los próximos días;
  - focos de satélite a menos de 30 km;
  - `avisos`, de mayor a menor gravedad: `nivel` (`alto`, `medio`, `humo`, `info`), `titulo` y `txt` ya redactados;
  - `foto_segura`, si se le puede pedir una foto sin ponerla en peligro;
  - `demo`, si el servidor está en modo demostración.
- **La posición exacta de cada vecino no se publica.** La consola trabaja con los incidentes (apartado 8), que agrupan los avisos.

## 8. Incidentes y alertas

- **`GET /api/incidentes?pruebas=1`**: incidentes, que agrupan focos de satélite y avisos de un mismo fuego.
  - Cada uno lleva posición, `metodo` (satélite, triangulación…), `incertidumbre_m`, `confirmado`, `n_satelite`, `n_reportes`, `cerca_de` y `frp_max`.
  - Con `pruebas=1` salen también los de prueba.
- **`GET /api/alertas?horas=48`**: alertas con simulación.
  - Cada una lleva su `key` de simulación, `estado` (`calculando`, `lista`, `error`, `cerrada`), `municipio` y `simulacro` (sí/no).
  - En el servidor de pruebas no hay respuesta automática al satélite, así que solo aparecen los simulacros que se lancen.
- **`POST /api/alertas/simulacro`** (`{"lat": 39.82, "lon": -6.36, "horas": 12}`): ensayo del circuito completo con un foco ficticio.
  - Responde enseguida con la alerta en estado `calculando`.
  - La simulación se hace por detrás: hay que consultar `/api/alertas` hasta que pase a `lista`.
- **`POST /api/alertas/{id}/cerrar`** (`{"motivo": "quema autorizada"}`) y **`/reabrir`**: cierran o reabren una alerta. Los simulacros no piden clave; las alertas reales, la clave de operador.

## 9. Territorio

- **`GET /api/lugar?lat=…&lon=…`**: cómo decir dónde está un punto.
  - Coordenadas en grados y minutos y en UTM, municipio, provincia, núcleo cercano y paraje.
  - Relieve, combustible y acceso más cercano por pista y por asfalto.
  - `radio`: una frase lista para dictar por radio.
- **`GET /api/vias?lat=…&lon=…&km=10`**: carreteras y pistas de OpenStreetMap en GeoJSON.
  - `c` es la clase: 1 = autovía o nacional … 6 = pista.
  - `ref` y `name`: matrícula y nombre.
- **`GET /api/capa/{name}?lat=…&lon=…&km=12`**: capas de OpenStreetMap alrededor de un punto. `name` puede ser `electricas`, `ferrocarril`, `conducciones`, `vulnerables` o `agua`.
- **`GET /api/combustibles`**: código → nombre de los modelos de combustible (documento 02).
- **`GET /api/terreno/{z}/{x}/{y}.png`**: teselas de elevación para el 3D, en codificación Terrarium: altura = R·256 + G + B/256 − 32768.
  - Usan el MDT de 5 m del IGN y, fuera de España, el de AWS.
  - La primera vez que se pide una zona tarda unos segundos.

## 10. Simulacro compartido

- **`GET /api/simulacro/v3`**: el «reloj» de un ejercicio que siguen a la vez la consola y las tabletas: `activo`, `guion`, `t_sim` (hora simulada, en ms), `vel` (velocidad) y `pausa`.
  - Para saber la hora simulada de ahora, cada pantalla usa `ahora` (la hora del servidor) para corregir su reloj.
- **`POST /api/simulacro/v3`**, con `{"accion": "iniciar", "guion": "casas2026", "t": <ms>, "vel": 60}`, y después `pausa`, `seguir`, `vel`, `ir` o `parar`.

## 11. Banco de pruebas y documentación

- **`GET /api/motor/eficiencia`**: lo que acierta cada versión del motor en el banco de incendios reales, por versión, por condiciones, por incendio y frente a otros modelos. Ocupa unos 300 kB.
  - Lo usa la página `/v3/motor.html`.
  - Cifras de la v27 en `precision.total`: 158 incendios, llegada a ±3 h en el 78 % de los frentes libres de las primeras 24 h (intervalo del 90 %: 73–83 %).
- **`GET /documentacion`**: esta documentación en HTML.

## 12. Las aplicaciones que ya existen

Sirven de ejemplo de uso: su código está en `web/` y la propia API las sirve.

| App | Dirección | Qué usa sobre todo |
|---|---|---|
| Consola regional (v3) | `/v3/consola.html` | alertas, incidentes, estado, riesgo, imágenes de los avisos y simulaciones ya hechas |
| Tableta del mando | `/v3/tableta.html` | alertas, riesgo y simulaciones ya hechas |
| App de vecinos (v3) | `/v3/app.html` | focos, lugar, modo, riesgo |
| Demo guiada | `/v3/demo.html` | simulacro compartido y visual del relieve |
| Eficiencia del motor | `/v3/motor.html` | motor/eficiencia |
| Consola anterior (con «Simular desde un punto») | `/consola/` | simular, simulación, focos, meteosat, frentes, incidentes, alertas y simulacros, lugar, riesgo |
| App de bomberos anterior | `/bombero/` | simular, simulación, frentes, incidentes, avisos, vías y capas |
| App ciudadana anterior | `/ciudadano/` | zona, avisos, IA de humo, visual del relieve, modo |
| Ficha imprimible | `/ficha/` | simulación |

Todas las v3 comparten `web/v3/core/`: la lectura de simulaciones (`datos.mjs`, `fuego.mjs`), las órbitas (`pasos.mjs`) y el simulacro compartido (`simulacro.mjs`).

## 13. Recomendaciones para la interfaz

- **No relanzar simulaciones.** Primero se busca si ya hay una: por su `key`, o con los mismos datos de entrada, que devuelven la guardada. Cada simulación nueva tarda minutos y gasta cupo de Open-Meteo.
- **Esperar sin bloquear.** `POST /api/simular` puede tardar 3 minutos. Hay que poner un tiempo máximo de 5 minutos, enseñar el progreso y no dejar que el usuario lance la misma simulación dos veces.
- **Decir siempre el estado de los datos:** `estado` de los focos, `error` dentro de la ficha, `avisos_error` en `/api/zona`. «No hay fuego» y «no lo sabemos» son mensajes distintos.
- **Horas:** se reciben en UTC y se enseñan en hora local. Los textos que ya traen hora (`txt`, `hora_peor`, `ficha`) están en hora de Madrid.
- **Mapas:** los GeoJSON van en WGS84. Las imágenes se colocan con sus 4 esquinas. La rejilla de tiempos está en UTM 30N.
- **Demostración:** si `/api/modo` dice `demo: true`, la interfaz lo marca bien visible.
- **Privacidad:** no guardar ni enseñar la posición exacta de los vecinos fuera de lo necesario. La API ya la quita de lo público.

## 14. Puntos de acceso retirados (30/10/2026)

No los usaba ninguna aplicación, o ya tenían sustituto. Si una app los pidiera, recibiría un 404.

| Retirado | Sustituto |
|---|---|
| `GET /api/terreno/estado` | `GET /api/estado` (campo `relieve`) |
| `GET /api/validacion`, `GET /api/validacion/mapa/{name}` y la página `/metodo/` (validación antigua, de la v2 y la v3) | `/documentacion` (documento 09) y `/v3/motor.html` (`GET /api/motor/eficiencia`). `/metodo/` redirige a `/documentacion` |
| `GET /api/reportes/recientes` (posición exacta de los vecinos, solo desde el servidor) | `GET /api/incidentes` |

Lo que se retiró está en `archivo/` (la página `/metodo/`) y en el historial del repositorio.

## Preguntas que suelen hacer

- **«¿Hay que autenticarse?»** No, en pruebas. En producción, las acciones sobre alertas y avisos reales piden la clave de operador.
- **«¿Puedo simular en Portugal o en Galicia?»** El motor sí (el banco tiene la zona oeste). La API, de momento, limita las simulaciones a Extremadura y alrededores.
- **«¿Hay WebSocket o avisos en tiempo real?»** No. Las apps preguntan cada cierto tiempo: los focos cada pocos minutos, las alertas cada 30–60 s mientras se calcula, el simulacro cada pocos segundos.
- **«¿Qué versión del motor responde?»** La de la copia de trabajo del servidor de pruebas: v27, la misma de esta documentación. El servidor de producción sigue en la v20 hasta que se despliegue.
