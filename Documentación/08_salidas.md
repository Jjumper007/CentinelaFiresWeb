# 08 · Salidas: de los minutos de llegada a lo que ve el usuario

**En una frase:** el motor entrega un mapa de minutos de llegada por escenario; de esa pila salen la probabilidad, las isócronas hora a hora, la longitud de llama, la llegada a pueblos, edificios y carreteras, y la ficha para la primera dotación.

```mermaid
flowchart LR
    A["A[escenario, fila, columna]<br/>minutos de llegada"] --> MED["Mediana de los escenarios<br/>(llegada típica)"]
    A --> PEOR["Mínimo de los escenarios<br/>(peor caso)"]
    A --> PROB["Probabilidad<br/>fracción de escenarios que llegan"]
    A --> ISO["Isócronas 1, 2, 3, 6, 12, 24, 48 h<br/>y el horizonte (mayoría de escenarios)"]
    RA["Velocidad a la llegada"] --> LL["Longitud de llama<br/>(Byram, mediana)"]
    HPA["Calor por unidad de área"] --> LL
    MED --> NUC["Pueblos: hora de llegada y probabilidad"]
    MED --> CAR["Carreteras cortadas y cuándo"]
    MED --> EDI["Edificios del Catastro alcanzables"]
    PROB --> NUC
    MED & PROB & LL --> FICHA["Ficha de la dotación"]
```

## 1. Lo que devuelve el motor (`sim.run`)

| Clave | Contenido |
|---|---|
| `A` | Minutos de llegada, forma (escenarios, filas, columnas); 1e30 = no llega en el horizonte |
| `RA` | Velocidad del fuego (m/min) con que llegó a cada celda, por escenario |
| `HPA` | Calor por unidad de área por combustible y hora, por escenario (para la intensidad) |
| `members` | Por escenario: modelo, etiqueta, tipo y series de viento, dirección, temperatura, humedad, humedad del combustible 1/10/100 h y racha; viento en el foco con el relieve |
| `window`, `transform`, `fuel`, `dem`, `bar` | Ventana simulada y sus capas |
| `extincion_modo` | `libre` (sin bomberos, por defecto), `tipica` o `fija`. Las pantallas lo dicen junto a cada cifra |
| `ascuas` | Configuración exacta del motor en esa simulación (piezas encendidas, coherencia, WindNinja usado o no…), con `config_sha1`, la huella de toda la configuración |
| `config` | Toda la configuración efectiva en el momento de la simulación (30/10/2026, `sim.configuracion()`): cada nombre en mayúsculas de `sim` y `fire` que se puede guardar en JSON, con lo que el banco o el visor le hayan cambiado (combustible, barreras, inicio, zona horaria…). Sin rutas ni variables de entorno |
| `meteo_fallos` | Modelos meteorológicos que no respondieron |
| `recalculo` | Solo en un recálculo con un frente observado (`motor/recalculo.py`, 01/11/2026; documento 07, apartado 3.1): hora y minuto del frente, origen, hectáreas observadas, descartadas y previas a esa hora, el perímetro observado (GeoJSON en lon, lat) y las celdas del borde que arden. `A` ya lleva lo observado como quemado (con la hora que tenía, acotada a la del frente) y `ha_inicio` va a `None` para que no se cuente dos veces |

Cada resultado lleva su versión y su configuración: cualquier cifra enseñada se puede reproducir.

## 2. Productos para las pantallas (`engine/centinela/products.py`)

| Producto | Cómo se calcula |
|---|---|
| **Llegada típica** | Mediana de los minutos de llegada de los escenarios, en cada celda |
| **Peor caso** | El mínimo de los escenarios: el escenario que llega antes |
| **Probabilidad** | Fracción de escenarios que llegan dentro del horizonte (con 6 escenarios: 0, 17, 33, 50, 67, 83 o 100 %) |
| **Isócronas** | Polígonos de lo alcanzado a 1, 2, 3, 6, 12, 24 y 48 h (las que caben en el horizonte) y al final del horizonte por la mayoría (≥ 50 %) de los escenarios, y hora a hora para animar el avance. **Envolvente:** lo que alcanza al menos un escenario |
| **Longitud de llama** | Para cada escenario, la intensidad de Byram con el calor de la hora de llegada y la velocidad de llegada, $I = H_A R/60$ y $L = 0{,}0775\,I^{0{,}46}$; después, la mediana de los escenarios |
| **Dirección de avance** | Rumbo del centroide de lo alcanzado en las 3 primeras horas y en todo el periodo, y distancia máxima |
| **Superficie hora a hora** | Hectáreas alcanzadas por hora: mediana, mínimo y máximo de los escenarios |
| **Pueblos** | Para cada núcleo de población del nomenclátor dentro de la zona: hora de llegada típica (lo más pronto a menos de 300 m) y probabilidad. Ordenados por hora |
| **Carreteras** | Vías por donde llega el fuego con probabilidad ≥ 50 % y a qué hora (las 12 primeras) |
| **Edificios** | Viviendas y edificios del Catastro a los que puede llegar el fuego |
| **Indicador de copas** | Dónde el fuego de superficie superaría la intensidad crítica para pasar a las copas (pinar y bosque con restos de 5 m o más) |
| **Capacidad de extinción según la llama** | Fracción de la zona con llama de menos de 1,2 m, de 1,2 a 2,4, de 2,4 a 3,4 y de más de 3,4 m (tabla de capacidad de la NWCG, el grupo nacional de coordinación de incendios forestales de EE. UU.; Andrews y Rothermel 1982). Es información, no una orden táctica |
| **Rejilla consultable** | Fichero compacto con mediana, peor caso, probabilidad y llama de cada celda, para consultar cualquier punto desde la tableta |

## 3. La ficha de la dotación

`engine/centinela/briefing.py` monta con estos productos la ficha que llega a la primera dotación:
- hacia dónde va el fuego;
- cuándo llega a cada pueblo y carretera, con su probabilidad;
- llama esperada y posible paso a copas;
- humedad del combustible y viento en el foco.

Reglas de las pantallas, del lado de las aplicaciones: cada cifra con su escenario, cada pieza con su etiqueta y nunca órdenes tácticas.

## 4. Desde la línea de órdenes

`python -m motor` escribe `resumen.json`, `isocronas.geojson`, `llegada_mediana.tif` (minutos; −1 = no llega) y `probabilidad.tif` (0 a 1) en EPSG:25830 (coordenadas UTM huso 30N). Se abren en QGIS, un programa libre de mapas (documento 01, apartado 7).

Las isócronas de la línea de órdenes no usan las mismas horas que las pantallas: son las de 1, 2, 3, 6, 12, 24, 36, 48, 72 y 96 h que caben en el horizonte pedido, sin añadir el final del horizonte (`motor/__main__.py`). Con `--horas 12` salen las de 1, 2, 3, 6 y 12 h; con `--horas 18`, las mismas, sin la de 18 h.

## Preguntas que suelen hacer

- **«¿Qué significa un 50 % de probabilidad?»** Que la mitad de los escenarios meteorológicos llevan el fuego ahí antes de esa hora. Hoy es la incertidumbre de la meteorología, no una probabilidad calibrada en sentido estricto. Que «un 70 % arda el 70 % de las veces» (fiabilidad) está en la hoja de ruta y se medirá con el banco (documento 10).
- **«¿Por qué se enseña la mediana y el peor caso?»** La mediana es lo más probable. El peor caso es lo que protege: el escenario que llega antes, que es el que hay que tener en cuenta para evacuar.
