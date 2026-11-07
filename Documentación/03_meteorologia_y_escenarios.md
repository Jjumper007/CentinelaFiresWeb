# 03 · Meteorología y escenarios

**En una frase:** el motor pide a Open-Meteo la previsión horaria de cinco modelos meteorológicos distintos y simula el fuego con cada uno por separado, más un escenario con rachas; de cuántos escenarios coinciden en cada celda sale la probabilidad.

```mermaid
flowchart TD
    OM["Open-Meteo<br/>(previsión viva, previsiones archivadas o ERA5)"] --> C["Caché en disco<br/>data/wx"]
    C --> M1["AROME-France HD 1,5 km"]
    C --> M2["ICON-EU 7 km"]
    C --> M3["ECMWF IFS 9 km"]
    C --> M4["ECMWF AIFS (IA)"]
    C --> M5["GFS (NOAA)"]
    M1 --> R["Escenario de rachas<br/>viento = (medio + racha) / 2"]
    M1 & M2 & M3 & M4 & M5 & R --> E["6 escenarios"]
    OBS["Viento observado en el sitio<br/>(fotos, dotación)"] -.->|"manda 2 h y se funde en 3"| E
    G["Rejilla de viento de AROME HD<br/>cada 4 km sobre la zona"] -.-> E
    E --> MTT["un cálculo de propagación por escenario"]
```

## 1. Qué variables se usan

Por cada modelo, serie **horaria** en el punto del inicio:

| Variable | Unidad | Para qué |
|---|---|---|
| Temperatura a 2 m | °C | Humedad del combustible muerto |
| Humedad relativa a 2 m | % | Humedad del combustible muerto |
| Viento medio a 10 m (velocidad y dirección) | m/s, grados | Empuje del viento en Rothermel y dirección del fuego |
| Racha máxima a 10 m | m/s | Escenario de rachas y viento efectivo |
| Precipitación | mm | Lluvia sobre el combustible (en validación, apagada) |

La serie empieza **72 h antes del inicio**: la humedad del combustible de 10 y 100 horas arrastra los días previos (documento 04).

## 2. Los modelos

| Clave | Modelo | Resolución | Quién |
|---|---|---|---|
| `arome_hd` | AROME-France HD | 1,5 km | Météo-France |
| `icon_eu` | ICON-EU | 7 km | DWD (Alemania) |
| `ifs` | ECMWF IFS | 9 km | Centro Europeo (ECMWF) |
| `aifs` | ECMWF AIFS | 0,25° | ECMWF: **modelo meteorológico de IA** |
| `gfs` | GFS | 0,25° (~25 km) en Europa | NOAA (EE. UU.) |
| `arome`, `arpege`, `ukmo` | otros disponibles | | Météo-France, Met Office |
| `era5` | Reanálisis ERA5 | ~31 km | ECMWF (solo para fechas pasadas sin previsiones archivadas) |

La producción usa los cinco primeros. Son de centros y técnicas distintas, así que sus errores no van juntos, que es lo que necesita un conjunto de escenarios.

## 3. De dónde sale el dato (`motor/meteo.py`)

| Situación | Servicio de Open-Meteo | Caché |
|---|---|---|
| Incendio actual o futuro | Previsión viva (`api.open-meteo.com`) | 30 minutos |
| Hace más de 2 días | Previsiones archivadas (`historical-forecast-api`) | Permanente |
| Fechas sin archivo (2016; 2017–2020 solo IFS) | ERA5 (`archive-api`) | Permanente |

- **Caché:** cada petición se guarda en `data/wx` con la huella SHA-1 de la URL y sus parámetros. Lo ya pedido no se vuelve a pedir: así el banco puede repetir cientos de incendios sin gastar cupo.
- **Robustez:**
  - con un error 429 (demasiadas peticiones), espera 65 s y reintenta;
  - sin red, deja de insistir durante un minuto para no bloquear cada modelo;
  - un modelo que no responde no tumba la simulación: se sigue con los demás y se anota en `meteo_fallos`.
- **En el banco:** las previsiones archivadas son las primeras horas de cada pasada de los modelos encadenadas. Se parecen a lo que pasó, pero no son la previsión que había a la hora del inicio. El banco mide la física con un tiempo meteorológico algo mejor que el de un incendio real.

## 4. Los escenarios

| Tipo | Qué es | Por defecto |
|---|---|---|
| **Medio** | Un escenario por modelo con datos, con su viento, temperatura y humedad | Sí: 5 |
| **Rachas** | El primer modelo que responda, con el viento a medio camino entre el medio y la racha: $U_r = (U + G)/2$ | Sí: 1 |
| Perturbados | Variaciones aleatorias del viento (±20 % en logaritmo), la dirección (±12°) y la velocidad del fuego (±30 %), con semilla fija por punto y hora | No (en validación) |
| Mezcla, híbridos | Viento de un modelo con la humedad de otros, para medir cada variable por separado | No (solo experimentos) |

- **Por qué el escenario de rachas:** el viento medio horario se queda corto en los días de fuego. Medido en el banco, sin ese escenario el balance cae −0,95.
- **Cómo da la probabilidad:** en cada celda, la fracción de escenarios en que el fuego llega antes de una hora dada. Con 6 escenarios, los valores posibles son 0, 1/6, 2/6… La isócrona por defecto es la mayoría (≥ 50 %).
- **Combinación con pesos** (`motor/conjunto.py`, en validación): cada escenario puede pesar según lo que acierta en el banco. Con pesos iguales es exactamente la mediana normal, así que sin pesos nada cambia.

## 5. Ajustes del viento antes de la física

### Rejilla de viento

En producción, el viento de AROME HD no se toma solo en el punto del inicio, sino en una **rejilla de 4 km** sobre toda la ventana. Las peticiones van en tandas de 50 puntos. Cada celda de 30 m usa el viento de su celda de 4 km. En el escenario de rachas, la rejilla se refuerza con el mismo factor que la serie del punto (corrección `rachas_rejilla`, v23).

### Norte geográfico frente a norte de la cuadrícula

Los modelos dan la dirección respecto al norte geográfico, y el núcleo trabaja en la cuadrícula UTM. La diferencia es la **convergencia de meridianos** γ, que en Extremadura va de 1,4° en el este a 2,7° en el oeste. El motor la suma a todas las direcciones (`sim.convergencia`, corrección `norte`, v23). WindNinja ya devuelve las direcciones en la cuadrícula, y a su giro se le quita γ para que quede solo el efecto del relieve.

### Hora local

La humedad depende de la hora solar. El motor pasa cada instante UTC a hora local con su cambio de horario: Madrid, o Lisboa en Portugal (corrección `horario`, v23). La v22 sumaba 2 h fijas todo el año.

### Viento observado

Si hay una observación en el sitio (fotos con el humo, dotación), con dirección y velocidad (`_aplica_viento_observado`):

1. El viento observado ya lleva el efecto del relieve del sitio. Para no aplicarlo dos veces, se pasa al «viento de la zona»: se le quita el giro y el factor del relieve en el foco, con una iteración de punto fijo (`_obs_a_zona`).
2. Manda **2 horas** desde la hora de la observación y se funde linealmente con los modelos en las **3 siguientes**.
3. Con viento observado no se usa la rejilla de viento: la rejilla de un modelo no lo vería.

## Preguntas que suelen hacer

- **«¿Por qué no un solo modelo, el mejor?»** Porque ningún modelo es el mejor siempre, y un único resultado da una falsa seguridad. El conjunto da la incertidumbre. En el banco se mide cada escenario por separado (`por_escenario`), y si uno acierta sistemáticamente más, se le puede dar más peso.
- **«¿Qué pasa si Open-Meteo cae?»** El modelo que no responde se salta y se anota. Sin ninguno, la simulación no puede hacerse y lo dice. Para producción sería recomendable un segundo proveedor o un servidor propio: Open-Meteo es de código abierto y se puede instalar en casa.
- **«¿Es gratis?»** La API pública de Open-Meteo tiene un plan gratuito con cupos y condiciones de uso no comercial; para explotación comercial hay planes de pago. Hay que revisarlo antes de un despliegue con clientes.
- **«¿La resolución del modelo meteorológico es suficiente?»** No para el relieve fino. Por eso el viento se corrige con WindNinja a 150 m (documento 05). La meteorología a escala de valle, sobre todo de noche, es uno de los límites conocidos (documento 10).
