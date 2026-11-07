# Centinela: el proyecto y su documentación

**En una frase:** Centinela detecta incendios forestales en Extremadura y el oeste peninsular, con satélites y avisos de los vecinos. Predice por dónde y cuándo avanzarán con un motor físico de propagación, y lo cuenta a la central, a los mandos en el terreno y a la población. Esta documentación explica cómo funciona y cuánto acierta.

Versión documentada: **motor v27** (`motor/sim.py`, `SIM_VERSION = 'v27'`), estado del 30/10/2026.

## 1. Qué es Centinela

```mermaid
flowchart LR
    subgraph DET["1 · Detectar"]
        SAT["Satélites<br/>VIIRS · MODIS · Sentinel-3 · Meteosat"]
        VEC["Avisos de vecinos<br/>foto + posición + rumbo"]
    end
    subgraph PRED["2 · Predecir"]
        MOT["Motor de propagación<br/>(física, 6 escenarios)"]
        BANCO["Banco de incendios reales<br/>(mide cada versión)"]
    end
    subgraph COM["3 · Comunicar"]
        CON["Consola regional"]
        TAB["Tableta del mando"]
        APP["App de vecinos"]
    end
    SAT --> INC["Incidentes y alertas"]
    VEC --> INC
    INC --> MOT
    MOT --> API["API (puerto 8120)"]
    BANCO -. valida .-> MOT
    API --> CON & TAB & APP
```

- **Detectar.** Los focos de calor de los satélites llegan cada pocos minutos; Meteosat, cada 10 min. Los avisos de los vecinos llevan foto, posición y rumbo de la cámara. Con varios avisos, el sistema triangula dónde está el fuego.
- **Predecir.** El motor simula el incendio con el relieve, la vegetación y el tiempo previsto por 5 modelos meteorológicos, más un escenario de rachas. De lo que coinciden los 6 escenarios sale la probabilidad de que el fuego llegue a cada sitio, y cuándo.
- **Comunicar.** La API sirve todo a las aplicaciones:
  - la consola de la central;
  - la tableta del mando, que funciona sin cobertura;
  - la app de vecinos, que avisa a quien está en peligro.
- **Medir.** Cada versión del motor se mide con incendios reales del pasado antes de adoptarla.

## 2. Estado a 30/10/2026

| Pieza | Estado |
|---|---|
| **Motor** | **v27** en la copia de desarrollo: Rothermel, viento sobre el relieve con WindNinja, matorral empírico, elipse en m/s y pavesas |
| **Servidor de producción** | Sigue en la **v20**. Desplegar una versión nueva necesita el OK de Juan Carlos |
| **Servidor de pruebas** | La API y las apps con la v27, abiertas a la red local en modo demostración (documento 16) |
| **Calibración de pesos (p1)** | En marcha por noches desde el 27/10. No adoptada: se decidirá con la regla del banco cuando termine |
| **Modo demostración** | Activo: los avisos de los vecinos no dan alertas reales y la IA externa de fotos está apagada, hasta que lo autorice la Junta |

### Cuánto acierta

Banco de **158 incendios reales** (Extremadura, resto del oeste de España y Portugal), en las primeras 24 h, con fuego libre, es decir, solo los frentes que ningún medio podía parar. Cada incendio pesa igual, con 6 escenarios:

- **Llegada:** acierta la hora de llegada del fuego con un margen de ±3 h en el **92 %** de los frentes de camino libre (117 incendios; 91 % en 118 antes de corregir las etiquetas del camino el 30/10/2026) y en el **78 %** de todos los frentes libres (intervalo del 90 %: 73–83 %).
- **Extensión:** la zona simulada coincide con la observada en un **0,85** (de 0 a 1). Se mide solo a menos de 1 km de los frentes libres, una zona que es el 3 % de lo que quema la v27. Premia llegar a más y no ve lo que el motor quema de más (09 §9).
- **Fuera de la muestra:** en los 93 incendios que nadie miró al ajustar el motor, la llegada con todos los frentes libres es del 84 % en España y del 68 % en Portugal.

El detalle, con las demás cifras y su escenario, está en el documento 09.

### Quién hace qué

| Quién | Qué |
|---|---|
| **Juan** | Motor de propagación, banco de pruebas, calibración y esta documentación |
| **Juan Carlos** | Entradas (satélites, fotos), aplicaciones, servidor de producción y despliegue |
| **Equipo de interfaz** | Las nuevas aplicaciones web, sobre la API (documentos 15 y 16) |

El código compartido está en el repositorio privado de Juan Carlos. Cada uno trabaja en sus ramas (`juan/…`, `jc/…`) y nadie fusiona lo del otro.

## 3. Cómo leer esta documentación

Cada documento empieza con un resumen de una línea («En una frase»). Después viene el detalle y, al final, las preguntas que suelen hacer sobre ese tema.

| Si eres… | Empieza por |
|---|---|
| **Sin perfil técnico** (10 minutos) | Este documento, el 01 y el 11 (preguntas previsibles) |
| **Desarrollador de la interfaz** | El 15 (API), el 16 (servidor de pruebas) y el 08 (qué produce una simulación) |
| **Interesado en la física** | Bases físicas y después los documentos 04 a 07 |
| **Evaluador** (cuánto acierta, qué falta) | El 09 (validación) y el 10 (límites y hoja de ruta) |
| **Quien va a usar el motor desde la terminal** | `GUIA_CLI.md` (raíz del proyecto) y el 14 |

| Nº | Documento | Qué responde |
|---|---|---|
| 01 | [Qué es el motor y cómo funciona una simulación](01_que_es_y_flujo.md) | Qué entra, qué sale, los pasos de una simulación, cómo está organizado el código, versiones |
| 02 | [Datos del territorio](02_datos_del_territorio.md) | Rejilla de 30 m, relieve, mapa de combustible y cómo se construye, barreras, memoria de incendios, satélite |
| 03 | [Meteorología y escenarios](03_meteorologia_y_escenarios.md) | De dónde sale el tiempo, qué modelos, por qué varios escenarios, viento observado |
| 04 | [Humedad del combustible](04_humedad_del_combustible.md) | Cómo se calcula la humedad del combustible muerto y vivo, con sus ecuaciones |
| 05 | [Viento sobre el relieve](05_viento_sobre_el_relieve.md) | WindNinja, MicroMet, viento a la altura de la llama, viento efectivo |
| 06 | [Velocidad del fuego: Rothermel](06_rothermel.md) | El modelo físico de velocidad, ecuación a ecuación, y la corrección empírica del matorral |
| 07 | [Propagación por el terreno](07_propagacion.md) | La elipse, el algoritmo de tiempo mínimo de llegada, el inicio, las pavesas, lo que está apagado |
| 08 | [Salidas](08_salidas.md) | Probabilidad, isócronas, llama, pueblos y carreteras amenazados, ficha |
| 09 | [Validación: cómo sabemos si acierta](09_validacion.md) | Banco de incendios reales, métricas, fuego libre, resultados por versión, comparación con otros modelos |
| 10 | [Límites conocidos y hoja de ruta](10_limites_y_hoja_de_ruta.md) | Dónde falla, qué se probó y no funcionó, qué viene (calibración, IA de corrección) |
| 11 | [Preguntas previsibles](11_preguntas_previsibles.md) | Respuestas cortas a lo que suelen preguntar en una evaluación técnica o de financiación |
| 12 | [Referencias](12_referencias.md) | Artículos y fuentes de datos citados |
| 13 | [Ideas con más recursos](13_ideas_con_mas_recursos.md) | Lo descartado por coste de cálculo o de datos, que se haría con más financiación y servidores |
| 14 | [El motor desde la línea de órdenes](14_linea_de_ordenes.md) | `python -m motor`: opciones, lo que pasa por dentro, ficheros de salida, variables de entorno, tiempos y errores |
| 15 | [La API: guía para desarrollar las aplicaciones](15_api.md) | Todos los puntos de acceso, cómo simular y qué devuelve, avisos, alertas, satélites, recomendaciones |
| 16 | [El servidor de pruebas en la red local](16_servidor_de_pruebas.md) | Cómo arrancarlo, abrirlo a otros ordenadores, sus límites y qué hacer si falla |
| BF | [Bases físicas](BasesFisicas.md) | La física del motor desde el nivel de 2.º de bachillerato hasta sus ecuaciones, con ejemplos numéricos. En el HTML tiene un chat de preguntas |

**Todo en una página:** `Centinela_motor.html`, en esta misma carpeta, o `http://<servidor>:8120/documentacion` con la API en marcha. Se regenera tras cada cambio con `herramientas/documentacion/genera_html.py`, en WSL.

### El chat de física

El HTML tiene un botón «Preguntar sobre la física» que responde preguntas sobre el documento de bases físicas (`engine/centinela/chat_docs.py`).
- **Dónde funciona:** solo abriendo la documentación desde la API (`/documentacion`). Abierto como fichero, explica cómo entrar.
- **Quién responde:** Claude Code en modo no interactivo (`claude -p`), con la cuenta de quien lo tenga instalado en el servidor. No usa claves de pago por uso. Se apaga con `CENTINELA_CHAT_DOCS=0` en `.env`. Tarda unos 10 s por respuesta.
- **Qué lee para responder:** el documento de bases físicas entero, las secciones de los demás documentos que más tienen que ver con la pregunta y los dos últimos intercambios.

## 4. El motor en un mapa

```mermaid
flowchart LR
    subgraph ENTRADAS["Entradas"]
        P["Punto y hora de inicio<br/>(o incendio en marcha)"]
        T["Territorio 30 m<br/>relieve · combustible · barreras"]
        M["Meteorología horaria<br/>5 modelos + rachas"]
        S["Satélite<br/>quemado reciente · Sentinel-2"]
    end
    subgraph FISICA["Física (por celda y hora)"]
        H["Humedad del combustible<br/>muerto y vivo"]
        V["Viento sobre el relieve<br/>WindNinja"]
        R["Velocidad de Rothermel<br/>+ matorral empírico"]
        E["Forma elíptica<br/>Anderson 1983"]
    end
    subgraph PROP["Propagación"]
        MTT["Tiempo mínimo de llegada<br/>(16 vecinos) + pavesas"]
    end
    subgraph SALIDAS["Salidas"]
        A["Minutos de llegada<br/>por escenario y celda"]
        PR["Probabilidad · isócronas<br/>llama · pueblos y vías"]
    end
    P --> MTT
    T --> R
    T --> V
    M --> H
    M --> V
    S --> T
    H --> R
    V --> R
    R --> E --> MTT --> A --> PR
```

## 5. Glosario

**El fuego y el motor**

| Término | Qué es |
|---|---|
| **Celda** | Cuadrado de 30 × 30 m del terreno. El motor trabaja con millones de ellas |
| **Escenario** | Una simulación completa con un modelo meteorológico. Cada simulación tiene 6 (5 modelos y uno de rachas); se calculan 4 a la vez. De lo que coinciden sale la probabilidad |
| **Velocidad de propagación** | Metros por minuto a los que avanza el fuego (en inglés, *rate of spread*, ROS) |
| **Cabeza, flancos, cola** | La parte del fuego que avanza a favor del viento (la más rápida), los lados y la parte trasera |
| **Modelo de combustible** | Tipo de vegetación con sus propiedades físicas estándar (carga, tamaño, altura). Se usan los 13 de Anderson (1982) |
| **Humedad del combustible muerto** | Agua en la vegetación seca (hojarasca, ramitas). Clases 1 h, 10 h y 100 h, según lo que tardan en secarse |
| **Humedad viva** | Agua en las plantas vivas (hojas del matorral, hierba verde) |
| **Tiempo mínimo de llegada** | El algoritmo que calcula, para cada celda, el primer minuto en que llega el fuego por el camino más rápido |
| **Pavesas** | Brasas que lleva el viento y encienden focos secundarios por delante del frente. Activas desde la v27 |
| **A0** | El inicio robusto: si el punto de inicio cae en una carretera o en algo que no arde, el motor busca combustible cerca |
| **Pesos (p1)** | Factores de ajuste de la física, calibrados con el banco. Van en una línea de versiones aparte (`v27+p1`) y están en calibración |

**Satélites y datos**

| Término | Qué es |
|---|---|
| **Foco** | Un píxel de satélite con calor detectado: posición, hora y potencia |
| **Pasada** | Cuando un satélite pasa sobre la zona. En el banco, «pasada» es también una ronda completa de simulaciones con una versión del motor |
| **FRP** | Potencia radiativa del fuego, en MW: la energía que emite el foco. Cuanto mayor, más intenso |
| **VIIRS, MODIS** | Sensores de satélites de la NASA y la NOAA que detectan focos de calor (píxeles de 375 m y 1 km) |
| **FIRMS** | El servicio de la NASA que publica esos focos casi en tiempo real |
| **Meteosat (MTG)** | Satélite europeo geoestacionario: ve la península cada 10 min, con píxeles de unos 2 km |
| **Sentinel-2** | Satélite europeo de imagen (10 m). Dice si un cultivo sigue verde |
| **EFFIS** | El sistema europeo de información de incendios: perímetros de lo quemado |
| **Open-Meteo** | El servicio de donde salen las previsiones meteorológicas. Su plan gratuito tiene cupo |

**La validación**

| Término | Qué es |
|---|---|
| **Banco** | La colección de incendios reales con la que se mide cada versión del motor |
| **Fuego libre** | Frentes que ningún medio podía parar (satélite con mucha potencia). Es la medida del banco, porque no la contamina la extinción |
| **Camino libre** | Un foco libre al que el fuego llegó sin pasar por ningún momento en que se pudiera controlar. Es la medida más limpia |
| **Llegada a ±3 h** | El motor acierta un foco si el fuego simulado llega en el intervalo en que el satélite lo vio aparecer, con 3 h de margen |
| **Extensión** | Lo que coinciden la zona quemada simulada y la observada, de 0 a 1 |
| **Los 65, los 93, los 158** | Los 65 incendios «de siempre», con los que se eligieron las versiones hasta la v26; los 93 nuevos (ampliación del 25/10), que nadie miró al elegirlas; los 158, todos juntos |
| **Intervalo del 90 %** | El margen de la cifra: con otros incendios parecidos, el resultado caería ahí 9 de cada 10 veces |
| **pyretechnics** | Programa externo de código abierto con los modelos de referencia de EE. UU. (FARSITE/FlamMap, ELMFIRE). No forma parte de Centinela: solo se usa en el banco para compararse |

## 6. Dónde está cada cosa

```
motor/                  el motor de propagación (lo que se valida y se despliega)
  sim.py                orquestación: datos, escenarios, inicio, núcleo en paralelo, resultado
  fire.py               física: Rothermel, humedad, elipse, tiempo mínimo de llegada (numba)
  meteo.py              meteorología de Open-Meteo, con caché
  windninja.py          viento sobre el relieve (WindNinja)
  inicio.py             inicio robusto desde un punto (A0)
  s2.py · fwi.py        Sentinel-2 · índice FWI (sequía → humedad viva)
  piro.py · conjunto.py viento del propio incendio (apagado) · combinación de escenarios (en validación)
  pesos/                pesos calibrados de la física (p1, en calibración)
  __main__.py           línea de órdenes: python -m motor …
api/main.py             la API (FastAPI, puerto 8120); también sirve las apps
web/v3/                 apps actuales: consola, tableta, app de vecinos, demo, eficiencia del motor
web/                    apps anteriores (plan B): consola, bombero, ciudadano, ficha
engine/                 operación y productos para las pantallas
  centinela/            ficha, avisos, alertas automáticas, satélites, IA de humo, lugar, relieve 3D
  auto_run.py · vigia.py · risk_daily.py   tareas periódicas: respuesta automática, vigilante, riesgo FWI
  prep_*.py             construcción de las capas del territorio
visor/                  visor del motor: clic, 24 h y barra de tiempo en 3D (puerto 8130)
tests/ascuas/           banco de incendios reales, calibración de pesos, referencia pyretechnics
herramientas/           descarga de datos, WindNinja, copia a WSL, servidor de pruebas, generador del HTML
Documentación/          esta documentación
docs/                   notas de trabajo (calibración; históricos del 25/10)
reports/                informes (fuego libre con bajo acierto)
archivo/                lo que ya no se usa, conservado (ver su LEEME)
TRASPASO/               traspaso entre sesiones de trabajo
data/ · var/ · logs/    datos del territorio, resultados y registros (no van al repositorio)
```

Los módulos `engine/centinela/sim.py`, `fire.py`, `meteo.py`, `s2.py` y `fwi.py` son alias de los de `motor/`: hay un solo motor.
