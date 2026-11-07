# 14 · El motor desde la línea de órdenes

**En una frase:** `python -m motor` simula un incendio desde un punto y una hora, sin la API ni las apps. Usa la misma física y la misma configuración que el resto del sistema y deja cuatro ficheros que se abren en QGIS: el resumen, las isócronas, los minutos de llegada y la probabilidad.

Código: `motor/__main__.py`. Versión documentada: **v28** (31/10/2026). La guía rápida para el día a día está en `GUIA_CLI.md`; este documento explica qué hace cada opción y qué pasa por dentro.

```mermaid
flowchart LR
    O["Orden<br/>--lon --lat --t0 --horas …"] --> V["Comprueba la entrada<br/>(fecha, modelos)"]
    V --> R{"¿AROME HD tiene datos<br/>ese día?"}
    R -->|sí| G["Rejilla de viento<br/>de 4 km"]
    R -->|no| P["Viento de un punto"]
    G --> S["sim.run<br/>(la simulación completa)"]
    P --> S
    S --> F["Ficheros en var/cli/…<br/>resumen · isócronas · llegada · probabilidad"]
    S --> T["Resumen en pantalla<br/>hectáreas hora a hora"]
    E["Variables de entorno<br/>CENTINELA_*"] -.-> S
```

## 1. Dónde y cómo se ejecuta

- **Solo en Linux.** El motor usa funciones de Linux (`fcntl`, `setsid`). En este equipo corre en **WSL Ubuntu** (WSL: el Linux que va dentro de Windows), en `~/centinela2`, con el Python 3.10 de `venv/`.
- **Antes de usarlo,** se copian los cambios de Windows a WSL y se le dice al motor dónde están sus datos. En los ejemplos, `<carpeta del proyecto>` es la carpeta del proyecto en Windows vista desde WSL (empieza por `/mnt/c/...`), y `<CENTINELA_BASE>` es la carpeta de WSL donde corre el motor con sus datos (aquí, `~/centinela2`):

```
bash "<carpeta del proyecto>/herramientas/wsl/sincroniza.sh"
cd ~/centinela2
export CENTINELA_BASE=$HOME/centinela2
```

- **La orden mínima:**

```
venv/bin/python -m motor --lon -6.3648 --lat 39.8206 --t0 2026-08-01T11:38 --horas 12
```

- **La hora va en UTC** (hora universal). En verano, la hora de Madrid menos 2 h; en invierno, menos 1 h. Las 13:38 del 1 de agosto en Madrid son `2026-08-01T11:38`. Se puede terminar en `Z`; los segundos se descartan.
- **Desde Windows** (Git Bash o PowerShell), siempre con un script `.sh` lanzado como fichero, nunca con `bash -c '...'`: ahí las variables pueden quedar vacías (pasó una vez con un `rsync`):

```
powershell.exe -NoProfile -Command "wsl -d Ubuntu bash '<carpeta del proyecto>/mi_simulacion.sh'"
```

## 2. Qué pasa por dentro, paso a paso

1. **Lee y comprueba la entrada.**
   - La fecha tiene que ser válida.
   - Cada modelo tiene que estar en la lista de `motor/meteo.py` (apartado 4).
   - Sin `--lon`, `--lat` y `--t0` se para con un mensaje, salvo con `--version`.
2. **Decide el viento.** Con `--rejilla-km` distinto de 0 (4 km por defecto) y AROME HD entre los modelos, pregunta si AROME HD tiene datos ese día.
   - Es la misma petición que hará la simulación: queda en caché y no gasta cupo dos veces.
   - Si los tiene, el escenario de AROME HD usa el viento en una **rejilla de 4 km** alrededor del fuego.
   - Si no, todos los escenarios usan el viento de un punto.
3. **Simula** (`sim.run`, la misma función que usan la API y el banco):
   1. ventana de la rejilla de 30 m alrededor del punto: por defecto, de lado 2 × mín(45, máx(12, 1,2 × horas)) km, unos 58 km para 24 h;
   2. capas: relieve, combustible (`fuel30_v3.tif`), barreras (carreteras, ríos);
   3. lo quemado en los 3 años anteriores arde como pasto disperso;
   4. viento sobre el relieve con WindNinja: la biblioteca de 8 direcciones de esa ventana, que se calcula una vez y se guarda;
   5. un escenario por modelo meteorológico (más el de rachas): humedad del combustible muerto hora a hora, humedad viva y viento;
   6. celdas de inicio con el inicio robusto A0: si el punto cae en una carretera o en algo que no arde, busca combustible cerca;
   7. cada escenario por el núcleo (tiempo mínimo de llegada con 16 vecinos), con Rothermel, el matorral empírico (solo hacia la cabeza, v28), la elipse (×2, v28) y las **pavesas** (v27; con la intensidad del frente que llega y solo con viento, v28). Los escenarios corren en paralelo (`CENTINELA_HILOS`).
4. **Escribe los ficheros** (apartado 5) y **un resumen en pantalla**: los escenarios, los modelos que no respondieron y las hectáreas a 1, 2, 3, 6, 12, 24… h (mediana, mínimo y máximo de los escenarios).

La documentación de cada paso de la física está en los documentos 02 a 07.

## 3. Las opciones

| Opción | Por defecto | Qué hace | Cuándo usarla |
|---|---|---|---|
| `--lon`, `--lat` | — (obligatorias) | Punto de inicio en grados (WGS84) | Siempre |
| `--t0` | — (obligatoria) | Hora de inicio en **UTC**, formato `2026-08-01T11:38` | Siempre |
| `--horas N` | 24 | Horizonte de la simulación. También fija el tamaño de la zona simulada si no se da `--semilado-km` | Más horas, más zona y más tiempo de cálculo |
| `--modelos a,b,c` | `arome_hd,icon_eu,ifs,aifs,gfs` | Modelos meteorológicos, uno por escenario. Los mismos que la API | `era5` para fechas sin previsiones archivadas; uno solo para ir más rápido |
| `--sin-rachas` | (con rachas) | Quita el escenario de rachas, el que usa (viento medio + racha) / 2 | Para medir o comparar |
| `--rejilla-km N` | 4 | Viento de AROME HD en una rejilla de N km; 0, viento de un punto | 0 con ERA5 o para ahorrar cupo: cada punto de la rejilla es una petición |
| `--s2` | (sin Sentinel-2) | Busca la última imagen sin nubes de Sentinel-2: los cultivos que siguen verdes en verano no arden. Espera hasta 120 s | Cuando haya regadíos o cultivos verdes en la zona. Descarga imágenes: más lento |
| `--dc N` | (tabla por mes) | Drought Code (sequía acumulada del sistema canadiense) para la humedad del matorral vivo: 125 − 0,085·DC, entre 60 y 140 % | Si se conoce el DC del día (lo publican los servicios meteorológicos) |
| `--sin-extincion` | (fuego libre) | Fuerza el fuego libre aunque `CENTINELA_EXTINCION` esté puesta | Sin esa variable no cambia nada: el motor ya simula el fuego libre |
| `--semilado-km N` | mín(45, máx(12, 1,2 × horas)) | Mitad del lado de la zona simulada | Incendios que se saldrían de la zona; o zonas pequeñas para ir rápido |
| `--salida carpeta` | `var/cli/<inicio>_<punto>` | Dónde dejar los ficheros | Para guardarlos aparte |
| `--detalle` | (sin registro) | Muestra el registro del motor paso a paso con los segundos: memoria de incendios, WindNinja, cada modelo meteorológico, cada escenario | Para ver dónde se va el tiempo o qué ha fallado |
| `--version` | — | Muestra la versión y la configuración que va a usar el motor, y sale | Antes de una simulación importante, para dejar constancia |

**`--version`** enseña lo que el motor va a usar de verdad con las variables de entorno que haya puestas:

```
{
 "version": "v28",            física + pesos (sim.VERSION): "v28" o "v28+p1"
 "fisica": "v28",             la versión de la física (sim.SIM_VERSION)
 "pesos": null,               los pesos calibrados en uso (CENTINELA_PESOS); null = la física sola
 "coherencia": [...],         correcciones de la v23 activas (CENTINELA_COHERENCIA)
 "windninja": true,           viento sobre el relieve con WindNinja
 "micromet": false,           MicroMet (solo si no hay WindNinja)
 "matorral": true,            velocidad empírica en matorral (v25)
 "elipse": "m/s",             unidades del viento en la elipse (v26)
 "pavesas": 0.1,              pavesas por celda y MW/m (v27); 0 = sin focos secundarios
 "copas": false,              paso a copas en la propagación (en prueba)
 "viento_del_incendio": false,  potencial pirogénico (descartado)
 "extincion": null,           extinción supuesta (CENTINELA_EXTINCION); null = fuego libre
 "escenarios_a_la_vez": 4,    CENTINELA_HILOS
 "datos": "<CENTINELA_BASE>"   la carpeta de datos (CENTINELA_BASE)
}
```

## 4. Los modelos meteorológicos

`--modelos` admite los nombres de `motor/meteo.py`. Todos se piden a Open-Meteo y quedan guardados en `data/wx`:

| Nombre | Modelo | Notas |
|---|---|---|
| `arome_hd` | AROME-France HD, 1,5 km (Météo-France) | El más fino; también da la rejilla de viento |
| `arome` | AROME-France, 2,5 km | |
| `icon_eu` | ICON-EU, 7 km (DWD) | |
| `ifs` | ECMWF IFS, 9 km | Con archivo más largo |
| `aifs` | ECMWF AIFS, 0,25° | Modelo de inteligencia artificial del ECMWF |
| `gfs` | GFS (NOAA) | Con archivo más largo |
| `ukmo` | UKMO, 10 km (Met Office) | |
| `arpege` | ARPEGE Europa (Météo-France) | |
| `era5` | Reanálisis ERA5 (ECMWF) | Para cualquier fecha pasada; no es una previsión |

- **Por defecto,** los cinco de la API más el escenario de rachas: 6 escenarios. El resultado es la **mediana** de sus tiempos de llegada.
- **Fechas antiguas.** Los modelos de previsión solo tienen archivo desde hace unos años; para incendios de 2021 y antes casi solo quedan IFS y GFS. Si ningún modelo tiene datos, el motor lo dice y sale con el código 2; entonces:

```
venv/bin/python -m motor --lon … --lat … --t0 … --modelos era5 --rejilla-km 0
```

## 5. Los ficheros de salida

Van a `var/cli/<AAAAMMDD_HHMM>_<lat>_<lon>/`, con la «m» en lugar del signo menos. Por ejemplo, `var/cli/20260801_1138_39.821_m6.365/`.

| Fichero | Qué es | Formato |
|---|---|---|
| `resumen.json` | La entrada, la configuración del motor (lo mismo que `--version`), los segundos, los escenarios, los modelos sin respuesta, si hubo extinción, la superficie hora a hora y el detalle de las piezas activas (`ascuas`: matorral, elipse, pavesas, viento del incendio, cinturón, WindNinja…) | JSON |
| `isocronas.geojson` | Zona alcanzada por la **mayoría de los escenarios** (la mitad o más) a 1, 2, 3, 6, 12, 24, 36, 48, 72 y 96 h, las que caben en el horizonte, con su superficie en hectáreas | GeoJSON en WGS84 |
| `llegada_mediana.tif` | Minuto de llegada del fuego a cada celda de 30 m: la mediana de los escenarios; −1 donde no llega | GeoTIFF, EPSG:25830 (UTM 30 N), comprimido |
| `probabilidad.tif` | Fracción de escenarios en los que el fuego llega a la celda dentro del horizonte (0 a 1). Es el acuerdo entre escenarios, todavía sin calibrar (documento 10) | GeoTIFF, EPSG:25830 |

**En pantalla:**

```
Centinela v27 · inicio 39.8206, -6.3648 · 2026-08-01 11:38 UTC · 12 h · arome_hd, icon_eu, ifs, aifs, gfs · rejilla 4 km
6 escenarios: …

  hora  ha (mediana)    minimo    maximo
    1h           …         …         …
    …
Calculado en … s. Ficheros en var/cli/…
```

Los `.tif` y el `.geojson` se abren en **QGIS**. Son datos privados de Centinela: no se suben a visores web ni a servicios externos.

## 6. La configuración del motor: variables de entorno

La configuración va **delante de la orden**, como variables de entorno. Así cada versión anterior se reproduce exacta y cada pieza nueva se mide encendida y apagada:

```
CENTINELA_ELONGA=1 venv/bin/python -m motor --lon … --lat … --t0 …        (la v28 con la elipse de Anderson sin alargar)
```

### 6.1 Datos y rutas

| Variable | Por defecto | Qué es |
|---|---|---|
| `CENTINELA_BASE` | la carpeta que contiene `motor/` | Dónde están `data/` (capas, meteorología) y `var/` (cachés, salidas) |
| `CENTINELA_FUEL` | `fuel30_v3.tif` | Mapa de combustible de `data/grid/`. El banco usa otros en Portugal (COSc) y en la ampliación (`fuel30_v3b.tif`) |
| `CENTINELA_BARRERAS` | `barrier30.tif` | Mapa de barreras (`barrier30_b.tif`, con Galicia) |
| `CENTINELA_TZ` | `Europe/Madrid` | Hora local (secado al sol, día y noche); en Portugal, `Europe/Lisbon` |
| `CENTINELA_WINDNINJA_EXE` | `~/windninja/bin/WindNinja_cli.exe` | Programa de WindNinja |
| `CENTINELA_WINDNINJA_TRABAJO` | junto al programa | Carpeta de trabajo de WindNinja (tiene que poder leerla Windows) |
| `CENTINELA_WINDNINJA_CACHE` | `var/windninja` | Bibliotecas de viento guardadas por ventana |

### 6.2 La física de cada versión (encendida por defecto)

| Variable | Por defecto | Qué hace | Versión |
|---|---|---|---|
| `CENTINELA_INICIO` | `grueso150` | Inicio robusto A0 | v20 |
| `CENTINELA_WINDNINJA` | `1` | Viento sobre el relieve con WindNinja; `0`, MicroMet (v21) | v22 |
| `CENTINELA_WINDNINJA_MALLA` | `150` | Malla de WindNinja (m) | |
| `CENTINELA_VR`, `CENTINELA_VR_ETA` | `1`, `2000` | MicroMet, solo sin WindNinja | v21 |
| `CENTINELA_COHERENCIA` | `defecto` | Correcciones de la v23: `defecto`, `todas`, `ninguna` o una lista (`rachas_rejilla`, `rachas_modelo`, `hora`, `norte`, `sectores`, `horario`, `viento_obs`, `ficha`, `ladera`, `humedad_1h`, `viento_efectivo`). El viento efectivo de la v24 sale de `defecto` en la v28; `defecto,viento_efectivo` lo vuelve a poner | v23–v24, v28 |
| `CENTINELA_RACHAS` | `1` | Escenario de rachas; `0`, sin él aunque se pida | |
| `CENTINELA_MATORRAL` | `1` | Velocidad empírica en matorral | v25 |
| `CENTINELA_MATORRAL_TOPE` | `4` | Tope del factor del matorral | |
| `CENTINELA_ELIPSE` | `ms` | Viento de la elipse en m/s; `mph`, como hasta la v25 | v26 |
| `CENTINELA_PAVESAS` | `0.1` | Pavesas por celda y MW/m; `0`, sin focos secundarios (v26) | v27 |
| `CENTINELA_ELONGA` | `2` | Elipse más alargada con la misma cabeza: $L/B = 1 + 2\,(L/B_{\mathrm{Anderson}} - 1)$; `1`, la de Anderson, como hasta la v27 | **v28** |
| `CENTINELA_MATORRAL_FORMA` | `cabeza` | El factor empírico del matorral, solo hacia la cabeza (cos²), con flancos y cola de Rothermel; `todo`, en toda la elipse, como hasta la v27 | **v28** |
| `CENTINELA_PAVESAS_I` | `llegada` | Las pavesas salen con la intensidad del frente que quema la celda; `cabeza`, con la de la cabeza, como hasta la v27 | **v28** |
| `CENTINELA_PAVESAS_VIENTO` | `2,5` | Umbral de viento de las pavesas: rampa suave de 0 con 2 m/s a 1 con 5 m/s (viento a 20 pies); `0`, sin umbral, como hasta la v27 | **v28** |
| `CENTINELA_WAF` | `abrigo` | Abrigo del viento bajo el arbolado; `abierto` lo quita (experimento) | |
| `CENTINELA_SECADO` | `ventana` | Secado al sol de 9 a 19 h; `sol`, según la altura del sol (`CENTINELA_SECADO_PLENO`) | |

### 6.3 En prueba o descartado (apagado por defecto)

| Variable | Qué hace | Estado |
|---|---|---|
| `CENTINELA_EXTINCION` | Extinción supuesta: llama controlable de día y de noche, fracción de avance, horas hasta el ataque y, opcional, ángulo de la cabeza sin atacar (p. ej. `2.4,1.2,0.3,1`) | Apagada: el motor simula el fuego libre (documento 07) |
| `CENTINELA_COPAS` | Paso a copas en la propagación | En prueba |
| `CENTINELA_PIRO` (con `_ALFA`, `_MALLA`, `_ITER`, `_RELAJA`) | Viento que crea el propio incendio (potencial pirogénico) | Apagado y descartado en esta forma: probado el 26/10/2026 en 13 incendios, frena el fuego (documento 05 §6) |
| `CENTINELA_CINTURON` (con `_H`, `_R`, `_U`, `_REF`) | Cinturón térmico nocturno | Neutro |
| `CENTINELA_NOCHE_M1` | Factor de la humedad fina de noche | Experimento |
| `CENTINELA_LLUVIA` | La lluvia moja el combustible muerto | En validación |
| `CENTINELA_MATORRAL_ARB` | Matorral empírico bajo arbolado (`7` o `7,10`) | Aparcado |
| `CENTINELA_PERTURBA`, `CENTINELA_MEZCLA`, `CENTINELA_HIBRIDOS` | Escenarios perturbados o mezclados | En validación |
| `CENTINELA_ABRIGO` (con `_DMAX`, `_NORM`) | Abrigo topográfico Sx (sin WindNinja) | Sustituido por WindNinja |

### 6.4 Pesos, rendimiento y calibración

| Variable | Por defecto | Qué hace |
|---|---|---|
| `CENTINELA_PESOS` | vacía | Pesos calibrados sobre la física (`p1` = `motor/pesos/p1.json`); lo que corre pasa a llamarse `v28+p1`. `neutro`, todos a 1, da la física sola (`motor/pesos/LEEME.md`) |
| `CENTINELA_PESOS_FORZAR` | — | `1` permite unos pesos de otra física (solo pruebas) |
| `CENTINELA_HILOS` | `4` | Escenarios que se calculan a la vez |
| `CENTINELA_CAPTURA` | — | Carpeta donde el banco guarda cada incendio para la calibración de pesos (`tests/ascuas/calibra`) |

### 6.5 Reproducir una versión anterior

Las variables de cada versión están en `tests/ascuas/banco/versiones.json`. Por ejemplo:

| Versión | Variables |
|---|---|
| v27 | `CENTINELA_COHERENCIA=defecto,viento_efectivo CENTINELA_ELONGA=1 CENTINELA_MATORRAL_FORMA=todo CENTINELA_PAVESAS_I=cabeza CENTINELA_PAVESAS_VIENTO=0` |
| v26 | `CENTINELA_COHERENCIA=defecto,viento_efectivo CENTINELA_PAVESAS=0 CENTINELA_ELONGA=1 CENTINELA_MATORRAL_FORMA=todo` |
| v25 | `CENTINELA_COHERENCIA=defecto,viento_efectivo CENTINELA_ELIPSE=mph CENTINELA_PAVESAS=0 CENTINELA_ELONGA=1 CENTINELA_MATORRAL_FORMA=todo` |
| v24 | `CENTINELA_COHERENCIA=defecto,viento_efectivo CENTINELA_MATORRAL=0 CENTINELA_ELIPSE=mph CENTINELA_PAVESAS=0 CENTINELA_ELONGA=1` |
| v20 (la del servidor) | `CENTINELA_WINDNINJA=0 CENTINELA_VR=0 CENTINELA_COHERENCIA=ninguna CENTINELA_MATORRAL=0 CENTINELA_ELIPSE=mph CENTINELA_PAVESAS=0 CENTINELA_ELONGA=1` |

Desde la v28 (31/10/2026), las versiones anteriores llevan además `CENTINELA_ELONGA=1`, y desde la v24, la vuelta del viento efectivo; en la v25–v27, el matorral en toda la elipse, y en la v27, las pavesas de antes.

## 7. Tiempo de cálculo y cachés

- **La primera vez** se compila el núcleo (numba), uno o dos minutos. Queda guardado.
- **WindNinja** calcula la biblioteca de viento de una ventana nueva: de segundos a unos 4 min en incendios grandes. Se guarda en `var/windninja` y la siguiente simulación en la misma zona la reutiliza.
- **La meteorología** se guarda en `data/wx`: repetir una simulación no vuelve a pedir nada.
- **Con todo en caché,** una simulación de 6 escenarios tarda de segundos a unos minutos según el tamaño del incendio; la mediana es de 28 s con 8 núcleos y WindNinja sin caché (documento 09 §8). Lo que añaden las pavesas (v27, K = 0,1) no se ha cronometrado aparte; en el ejemplo de Casas de Millán (12 h, con caché) la v27 tardó 14 s.

## 8. Errores frecuentes

| Mensaje | Qué pasa | Qué hacer |
|---|---|---|
| `faltan --lon, --lat y --t0` | Falta la entrada | Darlas, o usar `--version` |
| `--t0 no es una fecha valida` | Formato | `AAAA-MM-DDTHH:MM`, en UTC |
| `modelos desconocidos: …` | Un nombre fuera de la lista del apartado 4 | Corregirlo |
| `Sin meteorologia: …` (código de salida 2) | Ningún modelo tiene datos de esa fecha | `--modelos era5 --rejilla-km 0` |
| `Open-Meteo sin respuesta` | Sin conexión o servicio caído; se reintenta varias veces | Esperar y repetir: lo ya pedido queda en caché |
| `windninja no disponible, se sigue sin el` (con `--detalle`) | No se encuentra o falla WindNinja | La simulación sigue sin el relieve en el viento: revisar `CENTINELA_WINDNINJA_EXE` |
| `pesos … calibrados sobre la fisica …` | Los pesos de `CENTINELA_PESOS` son de otra versión de la física | Usar los de la física actual o recalibrar |

**Códigos de salida:** 0 si todo va bien; 2 si la orden está mal escrita o no hay meteorología.

## 8 bis. Pruebas antes de tocar el motor (30/10/2026)

```bash
bash "<carpeta del proyecto>/tests/pruebas.sh"
```

En WSL, unos 60 s, sin red ni cupo (sincroniza antes). Pasa tres bloques y termina con error si falla alguno:
1. **Convenciones del núcleo** (`tests/ascuas/convenciones.py`): dirección del viento, pendiente, unidades de la elipse, hora de las tablas… con rejillas sintéticas.
2. **Unitarias** (`tests/regresion/unitarias.py`): la configuración que se guarda con cada resultado, las cachés que se escriben de golpe, la ficha con la misma física que el mapa, las etiquetas del camino, el veredicto de la skill y la carpeta base.
3. **Identidad** (`tests/regresion/identidad.py`): simula Cáceres 278488 con la meteorología en caché, con la red bloqueada, y compara los tiempos de llegada de los 6 escenarios con la huella guardada (`tests/regresion/huellas_v28.json`; la de la v27, `huellas_v27.json`).
   - Un cambio que no debe tocar la física tiene que dar «IDENTICO».
   - Cuando se adopte una versión nueva, se guarda su huella con `identidad.py --guarda`, nunca antes.

## 9. Diferencias con la API y con el banco

- **La API** (interfaz de programación que usan las apps; documento 15) usa la misma `sim.run` y los mismos modelos, pero con dos datos más **por defecto**: Sentinel-2 (campo `sentinel2`, verdadero si no se dice otra cosa) y el Drought Code del día y del sitio (`_dc_at` en `api/main.py`). La línea de órdenes solo los usa si se le dan `--s2` y `--dc`. Además, la API añade el viento observado si lo da el usuario, guarda los resultados por versión y configuración del motor (`sim.VERSION` y `sim.configuracion_sha1()`) y prepara los productos de las pantallas (ficha, pueblos y carreteras amenazados). El servidor de pruebas está en el documento 16.
- **El banco** (`tests/ascuas/banco/corre.py`) arranca el fuego desde el **perímetro o los focos vistos en la primera pasada del satélite**, no desde un punto. También ajusta el combustible y la hora local por país, y mide contra lo observado.
- **La línea de órdenes** arranca siempre desde un punto, con el inicio robusto A0, y no mide nada: es para simular y mirar el resultado.

## 10. Reglas de uso

- **Cupo de Open-Meteo.** El plan gratuito tiene cupo diario: no lances muchas simulaciones nuevas seguidas (fechas o puntos nuevos). Repetir lo ya pedido no gasta.
- **Privacidad.** Los ficheros de salida y los datos no se suben a repositorios, visores web ni servicios externos.
- **Modo demostración.** La línea de órdenes no avisa a nadie: solo calcula y escribe ficheros.

## Preguntas que suelen hacer

- **«¿Da lo mismo que la API?»** Solo si se le dan los mismos datos. Las dos llaman a `sim.run`, pero la API usa por defecto Sentinel-2 y el Drought Code del día; la línea de órdenes, no. Para acercarse a la API: `--s2` y `--dc` con el DC de ese día. Los resultados se pueden comparar porque cada uno lleva la versión del motor y su configuración (`resumen.json`, `motor`). La API está en el documento 15.
- **«¿Por qué la probabilidad no es una probabilidad de verdad?»** Es la fracción de escenarios meteorológicos que llevan el fuego a cada celda. Mide el acuerdo entre modelos, pero aún no está calibrada contra lo observado (documento 10 §4.4).
- **«¿Puedo simular con bomberos?»** Con `CENTINELA_EXTINCION`. Está apagada por defecto: Centinela simula el fuego libre, el peor caso, para que se pueda planificar a partir de él.
