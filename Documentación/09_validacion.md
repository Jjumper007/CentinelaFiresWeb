# 09 · Validación: cómo sabemos si acierta

**En una frase:** cada versión del motor se mide con el mismo banco de incendios reales de Extremadura, el resto del oeste de España y Portugal (624 simulados; 158 con fuego libre en sus primeras 24 h, que son los que deciden), simulándolos desde su inicio y comparando con lo que vio el satélite; el veredicto es el acierto en los frentes que ningún medio podía parar, porque es la única medida que no contamina la extinción.

> **Cifras de referencia (v27, la versión adoptada).** Cada cifra va con su escenario; una cifra sin escenario no se usa.
> - **Qué incendios:** 158 con fuego libre en sus primeras 24 h = 65 «de siempre» (Extremadura y zona oeste, con los que se eligieron las versiones hasta la v26) + 93 nuevos de la ampliación del 25/10/2026 (75 de Portugal y 18 de España), que nadie miró al elegir versión. 118 de los 158 tienen focos de **camino libre** (el fuego llegó a ellos sin pasar por un momento en que los medios pudieran pararlo).
> - **Llegada a ±3 h,** 6 escenarios (5 modelos meteorológicos + rachas), cada incendio pesa igual: **91,4 %** con camino libre (118 incendios; +4,2 [+1,8, +7,1] sobre la v26) y **78,4 %** con todos los frentes libres (158 incendios; intervalo del 90 %: 73,4–83,2). Por grupos, con todos los frentes libres: de siempre 88,4 %, nuevos de Portugal 68,4 %, nuevos de España 84,1 %.
> - **Corrección del 30/10/2026:** las etiquetas del camino tenían un fallo de redondeo (la pasada anterior quedaba fuera de la comprobación en 79 focos de 11 incendios; documento 10 §4 y `reports/Revisión estructural del motor.md`). Con las etiquetas corregidas, la v27 llega a tiempo al **92,1 %** de los frentes con camino libre (117 incendios, 837 focos). El 78,4 % con todos los frentes libres no depende de las etiquetas y no cambia. Desde el mismo día, la skill decide con los frentes libres de las primeras 24 h (`es_libre24`), como `compara_l24.py`.
> - **Extensión** (coincidencia entre lo simulado y lo que ardió, en la zona de fuego libre): **0,848** en los 158.
> - **Por incendio o por foco:** las cifras de arriba son por incendio (cada incendio pesa igual). Contando foco a foco salen más bajas, porque pesan más los incendios grandes (con la v26, 64 % por foco frente al 77 % por incendio).
> - **Seis escenarios o uno:** la cifra del sistema es la de 6 escenarios. Las comparaciones con FARSITE y ELMFIRE usan un escenario (el primer modelo meteorológico, sin rachas), que es lo que reciben ellos.
> - **Dónde corre:** en local, la v27; el servidor de producción sigue en la v20 hasta que se despliegue.

## 1. Principios

1. **Todo cambio se mide antes de adoptarse,** con el mismo banco y la misma regla, encendido y apagado. Cada versión se reproduce exactamente con sus variables de entorno (`tests/ascuas/banco/versiones.json`).
2. **Las pasadas no se borran nunca.** Cada versión deja sus resultados para compararla con las siguientes.
3. **Realismo físico primero.** Un cambio que mejora las cifras pero es menos físico no se adopta: suele estar compensando otro error.
4. **Se cuenta lo que no funciona.** El cinturón térmico, la extinción, la hora más cercana, la ladera o el NDMI se midieron y quedaron fuera, con sus cifras (documento 10).

## 2. El banco de incendios

```mermaid
flowchart LR
    subgraph EXT["Extremadura · 82 incendios"]
        d["desarrollo"]
        c["control"]
        a["ampliación"]
    end
    subgraph OE["Zona oeste · 401 incendios 2016–2025"]
        es["España alrededor: 110"]
        pt["Portugal: 291"]
    end
    subgraph AM["Ampliación 25/10 · 207 incendios simulados"]
        pt2["Portugal: 161"]
        es2["España: 46"]
    end
    EXT --> MED["Medidas por incendio"]
    OE --> MED
    AM --> MED
    MED --> V["Veredicto: fuego libre<br/>(las dos zonas juntas)"]
```

- **Extremadura:** 82 incendios con perímetro de EFFIS (el sistema europeo de información de incendios forestales), en tres grupos: desarrollo (se miran al analizar), control (no se miran para ajustar) y ampliación.
- **Zona oeste** (24/10/2026): los 401 incendios de EFFIS de 100 ha o más de 2016 a 2025 en las provincias españolas vecinas y en Portugal; 335 se pueden medir. **No se han usado para ajustar nada:** son la prueba de que el motor generaliza.
- **Ampliación del banco** (25/10/2026): los incendios de 2016 a 2025 que quedaban dentro de la misma rejilla del oeste (grupos `nuevo_pt2` y `nuevo_es2`; regla de selección fijada antes de calcular): 798 con ficha (647 de Portugal y 151 de España, con Ourense y Pontevedra). Se simularon 207 (161 y 46) de los 212 con algún foco potente en sus primeras 24 h.
- **Total:** 624 incendios simulados (82 + 335 + 207). De ellos, **158 tienen fuego libre en sus primeras 24 h** (65 de Extremadura y la zona oeste, y 93 de la ampliación): son los que dan el veredicto.
- **Cada incendio (ficha):**
  - perímetro final de EFFIS;
  - inicio oficial si es público (punto y hora) o, si no, la primera pasada de satélite convertida en zona quemada y frente activo, como hace la alerta automática;
    - **Solo 2 de los 82 incendios de Extremadura tienen inicio oficial.** En los otros 80, la simulación arranca con todo lo que vio la primera pasada ya quemado y su borde entero ardiendo.
    - **Cada píxel cuenta entero:** unas 14 ha en VIIRS y unas 100 ha en MODIS, más en los bordes de la imagen. Además se cierran los huecos de hasta 600 m.
    - **Si el satélite llega tarde, el inicio ya es casi todo el incendio** (medido el 31/10/2026):
      - en 45 de los 80, el inicio cubre al menos la mitad del perímetro final de EFFIS; en 21, más que el perímetro entero;
      - con la primera pasada solo de MODIS (25 incendios, casi siempre de noche), de mediana el 81 %; con VIIRS, el 50 %;
      - en el fuego libre de 24 h (158 incendios, más grandes), de mediana el 15 %, y más que EFFIS en 3.
    - **Cuánto pesa en el tamaño:**
      - el inicio es el 2 % del área final simulada (mediana); sin él, la v27 pasa de ×29,5 a ×28,8 el perímetro de EFFIS;
      - pero los 27 incendios que empiezan con el 80 % o más de su área real acaban en ×38, frente a ×27 los demás. El motor sigue quemando 24 h desde todo el borde un incendio que en la realidad ya estaba casi acabado;
      - el punto y la hora reales de inicio vendrían con los microdatos de la EGIF (pedidos, documento 10).
    - **En la medida del exceso de Juan Carlos no pesa** (`tests/ascuas/banco/exceso_inicio.py`, 31/10/2026). Quitando los 27 incendios que el satélite vio ya hechos:
      - los focos suaves «pronto» pasan del 39 % al 38 %, y el tamaño en los incendios suaves sigue en ×23,1;
      - el inicio solo da 5 de los 209 focos «pronto» (llegada a la hora 0);
      - ninguna pieza de las rondas 1 y 2 se acerca al −20 % ni con ellos ni sin ellos.
      - El exceso en condiciones suaves está en la propagación, no en cómo arranca el fuego.
  - todos los focos de satélite de VIIRS (375 m) y MODIS (1 km) de FIRMS (NASA), con su hora y su potencia radiativa (FRP).
- **Simulación:** con la configuración de producción (5 modelos + rachas, Sentinel-2) y el Drought Code de ERA5. En la zona oeste, sin la rejilla de viento, para ahorrar cupo meteorológico; se comprobó que en Extremadura no cambia el resultado (0,367 frente a 0,364).

## 3. Qué se mide

| Medida | Cómo | Qué dice |
|---|---|---|
| **Coincidencia de forma** (Dice) | Si ardieron n celdas, se toman las n celdas a las que el motor llega antes y se compara con lo quemado: 2·común/(n+n) | Si el fuego va hacia donde fue. No ve el tamaño: compara la forma |
| **AUC** | Probabilidad de que una celda quemada tenga un tiempo de llegada menor que una no quemada | Si el orden de llegada es bueno (0,5 = azar; 1 = perfecto) |
| **Referencia del círculo** | Las mismas medidas con un fuego circular que crece por igual en todas direcciones | Si el motor aporta algo sobre «no saber nada» |
| **Llegada a ±3 h** | Para cada foco nuevo (la primera vez que el satélite ve fuego en un sitio), la hora a la que llega el motor frente al intervalo entre la pasada anterior y la que lo vio. Error 0 si cae dentro; acierto si el error es de 3 h o menos | Si el motor llega a tiempo. Es lo que importa para avisar |
| **Tarde y pronto** | Fracción de focos a los que el motor llega más de 3 h tarde o antes de tiempo | El sesgo. Llegar tarde es el error peligroso: da más tiempo del que hay |
| **Tamaño final** | Hectáreas simuladas (mediana de los escenarios) frente a EFFIS, la menor entre la mayor | Informativo: lo real lleva dentro la extinción |
| **Calibración** | CRPS (puntuación del error de una previsión con probabilidad) y cobertura (si la llegada real cae entre el 10 y el 90 % de los escenarios) | Si la dispersión de los escenarios es honesta |

## 4. El fuego libre: la medida sin sesgo

- **El problema:** los incendios reales tienen bomberos. Un motor que simula fuego libre siempre «se pasa» en tamaño, y si se le añade extinción para acertar el tamaño, se estropea la física de los frentes (documento 07). La forma y el tamaño finales mezclan la física del fuego con la extinción.

- **La solución (24/10/2026):** medir solo donde no hubo extinción posible. Un **frente de fuego libre** es un foco que el satélite vio con tanta potencia que ningún medio podía pararlo:

$$\text{VIIRS: FRP} \ge 100\ \text{MW}\qquad\text{MODIS: FRP} \ge 270\ \text{MW}$$

- **Por qué esos umbrales:**
  1. La llama controlable con medios aéreos de día es de 2,4–3,4 m (Andrews y Rothermel 1982). Equivale a una intensidad de Byram de unos 1.700–4.000 kW/m, con $L = 0{,}0775\,I^{0{,}46}$.
  2. Un frente así, a lo ancho de un píxel de VIIRS (375 m), libera 650–1.500 MW.
  3. En torno al 15 % sale como radiación (Wooster y otros 2005): unos 100–220 MW de potencia radiativa. Con 100 MW se queda del lado prudente.
  4. El píxel de MODIS es casi 3 veces más ancho: 270 MW.

- **Cómo se cuenta:**
  - acierto a ±3 h en esos focos;
  - cada incendio pesa igual, para que no decidan los pocos con muchos focos;
  - intervalo del 90 % remuestreando incendios (*bootstrap*).

- **Sensibilidad al umbral** (v25 frente a v24, las dos zonas):

| Umbral VIIRS / MODIS | Incendios | v24 → v25 | Intervalo del 90 % |
|---|---|---|---|
| 50 / 135 MW | 76 | +2,6 | [+0,3, +5,0] |
| **100 / 270 MW (regla)** | **70** | **+4,9** | **[+2,0, +8,3]** |
| 200 / 540 MW | 37 | +3,8 | [−0,7, +9,4] |

  El veredicto no depende del umbral.

- **Lo quemado donde no ardió** (31/10/2026; medida nueva, informativa hasta que Juan decida si entra en la regla). La extensión de la regla solo mira a menos de 1 km de los frentes libres (§9). `tests/ascuas/banco/no_ardio.py` cuenta lo que el motor quema en las primeras 24 h, con la mediana de los escenarios, a más de 375 m del perímetro final de EFFIS (un píxel de VIIRS): allí el fuego real no llegó nunca.
  - **Todo lo de fuera** (`fuera_ha`), que incluye lo que pudieron parar los medios.
  - **Solo lo de fuera con llama de más de 3,4 m a la llegada** (`fuera_libre_ha`), la que según Andrews y Rothermel (1982) ningún medio para. Es el espejo de los frentes libres: allí la extinción no es excusa.
  - **Lo mismo con la llama de la v27 donde la v27 llega** (`fuera_libre_guarda_ha`), para que una variante no se libre bajando la llama.

  Va en cada resultado del banco (`no_ardio24`), y `tests/ascuas/banco/compara_no_ardio.py` compara las variantes con la base `m27` (la v27 con sus máscaras guardadas).

## 5. La regla de adopción y el procedimiento

- **Regla:** un cambio se adopta si es físicamente realista y **mejora el fuego libre** juntando Extremadura y la zona oeste. El balance de forma, llegada y tamaño se enseña, pero no decide. Si el intervalo toca el 0, el informe lo dice en la primera línea: «puede ser casualidad».

- **Procedimiento** (skill `medir-cambio-motor`, `.claude/skills/medir-cambio-motor/`):
  1. pruebas del núcleo sin red (`tests/ascuas/convenciones.py`: direcciones, pendiente, sectores, hora, norte, cada pieza);
  2. muestra rápida (14 incendios de Extremadura y 16 de la zona oeste, unos minutos) para descartar lo que empeora;
  3. banco entero;
  4. informe con el veredicto, por grupos y por condiciones (noche, combustible, pendiente, viento, distancia…).

## 6. Resultados

### 6.1 Por versión (fuego libre, acierto a ±3 h)

| Versión | Extremadura (17 incendios) | Las dos zonas (70 incendios) |
|---|---|---|
| v20 | 58 % | 68 % |
| v21 | 58 % | — |
| v22 | 57 % | — |
| v23 | 56 % | — |
| v24 | 62 % | 70 % |
| v25 | 65 % | 75 % |
| **v26** | **62 %** | **77 %** |

Esta tabla usa la medida anterior al 25/10/2026 (70 incendios con fuego libre en todo el horizonte simulado) y por eso acaba en la v26. La v27, con la medida actual (158 incendios, primeras 24 h), está en el apartado 7.2; la v28, en el 6.9.

v25 frente a v24: **+4,9 puntos [+2,0, +8,3]**. Frente a v20, la del servidor: **+7,3 [+2,8, +12,1]**. En la zona oeste sola, que nunca se usó para ajustar, la v25 acierta el 79 % de los frentes libres (53 incendios).

**v26** frente a v25: **+1,4 [−3,0, +5,9]** con 6 escenarios (el intervalo toca el 0) y **+3,8 [+0,2, +7,9]** con un escenario. En la zona oeste, el 81 %. La mejora está en las primeras 24 h; a partir de ahí llega antes de tiempo (apartado 6.6).

### 6.2 Forma y orden de llegada (v25)

- Coincidencia de forma: 0,364 en Extremadura y 0,339 en la zona oeste, casi lo mismo, así que generaliza.
- AUC de 0,844–0,851.
- Gana al círculo en el 62–66 % de los incendios.

### 6.3 Dónde acierta y dónde no

Frentes libres de las dos zonas (70 incendios, todo el horizonte), **Centinela v25** con un escenario, antes de corregir la elipse:

| Condición | Acierto | Error típico |
|---|---|---|
| De día | 73 % | 0 h |
| **De noche** | **26 %** | **+8 h tarde** |
| Viento flojo (< 3 m/s) | 38 % | +5,7 h |
| Arbolado | 38 % | +4,3 h |
| Más de 10 km del inicio | 11 % | +9,7 h |
| Pendiente fuerte (> 18°) | 58 % | 0 h |

Con la v25, el punto débil era **la noche**, y de ahí los recorridos largos: casi siempre pasan una noche y el retraso se acumula. La v26 (elipse, apartado 6.6) y la v27 (pavesas, apartado 7.2) lo han reducido mucho; lo que queda está en el documento 10.

### 6.4 ¿Manda el viento o la columna? (número convectivo de Byram)

Cada foco se clasifica con $N_c = 2gI/(\rho c_p T_a U^3)$: la potencia que el fuego mete en el aire (del satélite) frente a la del viento (del modelo). Por debajo de 2 manda el viento; por encima de 10, la columna de humo (`tests/ascuas/banco/columna.py`).

| Fuego libre | Manda el viento | Transición | Manda la columna |
|---|---|---|---|
| Focos | 236 | 216 | 164 |
| Centinela v25 | 74 % | 63 % | 43 % |
| FARSITE (pyretechnics, antes de la corrección del apartado 7) | 69 % | 61 % | 42 % |

- **De día,** los frentes con la columna mandando se aciertan bien (67 %).
- **De noche,** el 60 % de los frentes libres tienen la columna mandando (mucha potencia, viento flojo), y ahí fallan los dos motores (33 %).
- **Hipótesis:** de noche el fuego real sigue con su propio viento o con un viento real más fuerte que el previsto. Es la base de la propuesta de atmósfera acoplada (documento 10).

### 6.5 Pieza a pieza

Cada pieza propia apagada sobre la v25, con un escenario, en los 70 incendios con fuego libre (`tests/ascuas/referencia/piezas.py`):

| Pieza apagada | Cambio en fuego libre |
|---|---|
| Sin matorral empírico | **−3,0 [−5,5, −1,0]**: ayuda |
| Sin viento efectivo | **−2,1 [−4,9, −0,3]**: ayuda |
| Sin WindNinja | +0,4 [−0,8, +1,8]: neutro |
| Sin abrigo del arbolado | +0,8 [0, +1,8]: casi neutro |
| Secado al sol real (en lugar de 9–19 h) | −0,1: sin efecto |

### 6.6 La corrección de la elipse (v26)

Error de unidades en la forma elíptica: el viento iba en mi/h en lugar de m/s (documento 07). Su efecto, con 6 escenarios, en los frentes libres de las dos zonas (cada foco cuenta igual):

| Frentes libres | v25 | v26 |
|---|---|---|
| Primeras 24 h (470 focos) | 70 % | **79 %** |
| A partir de 24 h (146 focos) | 37 % | 14 %: llega antes de tiempo |
| De noche (193 focos) | 37 % | 41 % |
| Arbolado (82 focos) | 44 % | 52 % |
| Viento flojo (151 focos) | 40 % | 45 % |
| De día (423 focos) | 73 % | 73 % |

- **Con un escenario,** las mismas entradas que la referencia: noche del 26 % al 44 % y total del 73 % al 77 %.
- **Lo que empeora:** el tamaño final, de ×7 a ×15 frente a EFFIS, y la coincidencia de forma (−2,4 en Extremadura, −1,7 en la zona oeste). Un fuego libre con flancos realistas crece más que uno con bomberos.
  - **Medido otra vez el 31/10/2026,** en los 82 incendios de Extremadura con lo simulado al final de lo que duró cada uno, la mediana pasa de ×14,7 a ×24,6, y en los de 1.000 ha o más, de ×5,6 a ×13,0.
  - **A escala regional, la extinción explica de 1,4 a 4 veces,** así que buena parte es del motor (documento 10 §3; `tests/ascuas/banco/informes/tamano_versiones.md`).
- **Dónde ganó** (medido el 31/10/2026; primeras 24 h, 41 incendios de Extremadura con focos, 828 focos, cada incendio pesa igual): en todas las direcciones, no solo en la cabeza. Llegada a ±3 h de la v25 a la v26:
  - a 0–15° del viento, del 55 al 67 %;
  - a 45–90°, del 61 al 74 %;
  - a 90–180°, del 53 al 70 %.

  Los incendios reales también llegaron a los flancos y a la cola en sus primeras 24 h: estrechar la elipse sin más devolvería parte de la mejora (`tests/ascuas/banco/informes/lo_que_ve_la_regla.md`).
- **A partir de las 24 h, llega antes de tiempo.** La explicación más probable es la extinción real en los flancos: un frente «libre» cuando el satélite lo ve pudo llegar más tarde porque antes se frenaron los flancos por donde avanzaba. La elipse antigua, demasiado estrecha, imitaba ese freno sin querer.
- **En el exceso de condiciones suaves (31/10/2026),** con la medida de Juan Carlos (82 incendios de Extremadura, todo el horizonte), la elipse lleva el tamaño de los 28 incendios suaves de ×8,2 a ×15,4 el real.
  - Lo que llega antes de tiempo está casi todo después de las 24 h.
  - En las primeras 24 h, la v26 acierta más que la v25 también en los focos suaves (documento 10 §3).
  - La v27 sin pavesas (pasada `e_sinpav`) da exactamente lo mismo que `c_elipse_ms`.
- **Se adoptó por realismo**, como pide la regla: es un error de unidades demostrado.
- **Variantes descartadas:** quitar el viento efectivo o el escenario de rachas encima de la elipse corregida no aporta (+0,6 y +1,0 frente a la v25, dentro del margen de error).
- **Comprobación de identidad:** el motor tal como arranca reproduce exactamente la pasada medida (`identidad.sh c_elipse_ms`: idéntico en 3 incendios de tipos distintos).

### 6.7 Las piezas contra el exceso de extensión (31/10/2026)

Informe: `tests/ascuas/banco/informes/ronda2_piezas_veredicto.md`. Fuego libre de las primeras 24 h, 158 incendios, 6 escenarios, en avance libre, sin contar con la extinción.

- **El tamaño, con la medida nueva** (§4; mediana por incendio de lo quemado en 24 h entre el perímetro final de EFFIS):
  - la v27 da ×11,3. El 83 % de lo que quema cae fuera del perímetro real, y de eso el 96 % con llama de 3,4 m o menos;
  - cada pieza sola lo deja entre ×9,7 y ×9,9;
  - la aceleración, la intensidad que llega y el matorral hacia la cabeza juntas, ×7,6. A todo el horizonte (82 de Extremadura), de ×29,5 a ×25,3.
- **Lo que costó en focos cada pieza que agrandó el fuego** (mismo banco y mismo horizonte):

  | Versión | Llegada | Camino libre | Simulado al final de la pasada entre EFFIS |
  |---|---|---|---|
  | v20 | 69,2 % | 77,2 % | ×3,0 |
  | v25 (matorral, WindNinja…) | 74,3 % | 82,5 % | ×5,3 |
  | v26 (elipse en m/s) | 76,8 % | 87,8 % | ×12,1 |
  | v27 (pavesas) | 78,4 % | 92,1 % | ×17,7 |

- **Ninguna pieza cumple el criterio fijado el 30/10, ni sola ni juntas.** Las tres juntas mantienen la llegada (+0,13 frente a la v27 al mismo horizonte), pero pierden 1,9 puntos con camino libre y 2,0 en la extensión. El exceso de Juan Carlos baja un 11–13 %, y se pedía un 20 %.
- **Nota de método:** la v27 de referencia se simuló hasta 51–72 h en 27 incendios, y en uno (43873) solo el horizonte cambia la llegada de las primeras 24 h del 81 % al 14 %. Frente a una v27 al mismo horizonte, los cortafuegos de la ronda 1 no cambian nada (documento 10 §3).
- **Desde aquí, estrategia regresiva** (Juan, 31/10/2026): bajar el tamaño hacia ×4, en línea con la literatura del fuego libre, tocando lo que ya existe y sin física nueva, y manteniendo en lo posible el acierto de los focos (`PENDIENTE.md`; §6.8).

### 6.8 La estrategia regresiva (31/10/2026)

Informe: `tests/ascuas/banco/informes/estrategia_regresiva.md`.
- **Escenario:** el de §6.7, frente a la v27 al mismo horizonte (27 h).
- **Tamaño:** lo quemado en 24 h entre el perímetro final de EFFIS, mediana por incendio. Es la medida del ×4 propuesta; falta que Juan la confirme.

**Ronda 1: cada palanca que ya existe, sola** (comprobado):

| Palanca | Lo quemado en 24 h | Llegada | Camino libre | Extensión |
|---|---|---|---|---|
| v27 | ×11,3 | 78,0 % | 92,1 % | — |
| Elipse ×2 con la misma cabeza (`CENTINELA_ELONGA=2`) | ×7,3 | −0,4 [−1,6, +0,8] | −2,1 [−4,3, −0,1] | −2,5 [−3,3, −1,7] |
| K de las pavesas 0,02 (`CENTINELA_PAVESAS=0.02`) | ×8,8 | −0,2 [−0,9, +0,5] | −1,4 [−3,7, +0,3] | −0,8 [−1,2, −0,4] |
| Matorral solo hacia la cabeza (§6.7) | ×9,7 | −0,3 | −1,6 | −0,7 |
| Sin el escenario de rachas (`CENTINELA_RACHAS=0`) | ×10,3 | −0,4 [−1,3, +0,4] | −1,0 [−2,7, +0,3] | −1,3 [−1,9, −0,8] |
| Sin el viento efectivo | ×10,5 | −0,2 [−0,5, +0,1] | +0,1 [−0,1, +0,3] | −0,6 [−1,0, −0,3] |
| Saltos sobre la ladera | ×11,4 | +0,2 | −0,7 | +0,1 |
| Hora real, con `humedad_1h` | ×11,2 | +0,2 | +0,4 | −0,4 |

- **Dónde cuesta:** en el camino libre de los incendios nuevos de Portugal. Con K = 0,02 cae −4,0 [−9,9, +0,2], y con la elipse ×2, −3,2 [−7,4, −0,1].
- **La extensión baja con todo lo que encoge el fuego.** Lo que sobra no está junto a los focos libres (lo creo, sin comprobar foco a foco).
- **La elipse ×2 tiene base física:** a 24 h, los incendios reales son más alargados que la v27, y con la elipse ×2 siguen siéndolo.
  - Llerena: 1,72 con la v27, 1,95 con la elipse ×2 y 3,02 en EFFIS.
  - Casar de Cáceres: 1,33, 1,42 y 1,50.
  - Pinofranqueado: 1,42, 1,65 y 1,56.

**Ronda 2: combinaciones** (comprobado):

| Variante | Lo quemado en 24 h | Llegada | Camino libre | Extensión (media) |
|---|---|---|---|---|
| v27 | ×11,3 | 78,0 % | 92,1 % | 0,846 |
| K = 0,02, elipse ×2, matorral hacia la cabeza y sin viento efectivo | ×4,2 | −1,8 [−4,4, +0,8] | −7,1 [−10,6, −3,9] | 0,779 |
| Lo mismo, con las pavesas a la intensidad que llega | ×3,9 | −1,9 [−4,6, +0,8] | −6,8 [−10,1, −3,5] | 0,775 |
| Lo mismo que la primera, sin rachas | ×3,6 | −2,6 [−6,5, +1,4] | −10,0 [−14,6, −5,7] | — |
| Lo mismo que la primera, con la elipse ×3 | ×3,3 | −3,2 [−6,9, +0,5] | −8,9 [−13,0, −5,1] | — |

- **El ×4 sale con lo que ya existe,** y las palancas se multiplican casi exactamente. Lo que no se mantiene es el acierto: unos 7 puntos de camino libre.
- **Frente a la v25** (llegada 74,3 %, camino libre 82,5 %, extensión 0,739), con un tamaño parecido, acierta más. La v25 se simuló con el horizonte de la referencia.
- **Dónde se pierde:** en las primeras 12 h, sobre todo de noche entre las 6 y las 12 h desde el inicio, y a más de 5 km.
- **Dónde se gana:** después de 12 h, la v27 llega más de 3 h antes al 47 % de los focos, y las combinaciones lo bajan al 28 %.
- **En los 93 incendios nuevos,** que no se usaron para ajustar, la llegada sube o se queda igual; cae en los 65 de siempre.

**Ronda 3: las pavesas corregidas con base física, en lugar de bajar K** (comprobado). Con la elipse ×2, el matorral hacia la cabeza y sin viento efectivo, las pavesas pasan a salir:
- con la intensidad del frente que quema la celda;
- y solo con viento, de 0 con 2 m/s a enteras con 5 m/s, porque en calma la columna sube recta.

| Variante | Lo quemado en 24 h | Llegada | Camino libre | Extensión (media) | Cordura |
|---|---|---|---|---|---|
| Con K = 0,1 (`rc_fis`) | ×4,5 | −1,2 [−3,4, +1,1] | −5,8 [−8,9, −2,8] | 0,783 | ×1,00 |
| Lo mismo, sin rachas | ×3,9 | −2,4 [−6,0, +1,2] | −8,9 [−13,2, −4,8] | — | — |
| Lo mismo, con K = 0,02 | ×3,6 | −3,1 [−6,2, +0,1] | −8,4 [−12,4, −4,6] | — | — |

- **`rc_fis` es la que menos acierto pierde de todas,** y la única que pasa la prueba de cordura del revisor: con 1,5 m/s no salen pavesas. Con 4 m/s siguen saltando: ×3,78, frente a ×3,69 de la v27.
- **La frontera entre tamaño y camino libre** (frente a la v27): ×7,3 y −2,1 la elipse ×2 sola; ×4,5 y −5,8 (`rc_fis`); ×3,9 y −6,8 (con K = 0,02); ×3,3 y −8,9. Cada recorte cuesta más que el anterior.

**Comprobación final** (comprobado). Escenario: 82 incendios de Extremadura, todo el horizonte; lo real lleva dentro la extinción.

| | v27 | `rc_fis` | Con K = 0,02 |
|---|---|---|---|
| Tamaño final entre EFFIS, mediana | ×29,5 | ×17,1 | ×17,0 |
| Lo mismo, en los de 1.000 ha o más | ×19,1 | ×9,1 | ×8,4 |
| Focos suaves «pronto» (exceso de Juan Carlos) | 39 % | 30 % | 30 % |
| Robledo a 24 h | 11.445 ha | 2.714 ha | 3.623 ha |

- **A todo el horizonte, `rc_fis` queda como FARSITE** con las mismas entradas: ×16,2, y ×8,5 en los grandes.
- **Pasa el exceso** (−21,5 % y −48,7 %, se pedía −20 %) y Robledo (−76 %, se pedía −30 %). Los focos suaves tarde o sin llegar suben del 4 % al 15 %.
- **Adoptada como v28** el 31/10/2026 (Juan: «Adopta el v28 ejecutalo con todo el banco de datos, ENTERO»; §6.9).

### 6.9 La v28 con el banco entero (31/10–01/11/2026)

**La v28 es `rc_fis` por defecto.** La prueba de identidad da exactamente lo mismo:
- en 3 incendios, a todo el horizonte;
- en los 158 de la regla de 24 h, incendio a incendio;
- y `tests/pruebas.sh` sale con todas las pruebas bien (huella nueva: `tests/regresion/huellas_v28.json`).

**La regla de 24 h** (158 incendios, frente a la v27 de referencia):
- todos los frentes libres, 76,8 % [71,8, 81,7], −1,6 [−4,0, +0,8];
- con camino libre, 86,4 % [81,3, 91,1], −5,8 [−8,9, −2,8];
- en los 93 nuevos, 73,1 % (+1,6);
- nota más baja de los tres grupos: del 68,4 % al 69,5 %.

**El banco entero, a todo el horizonte** (`ver_v28`; informe en `tests/ascuas/banco/informes/ver_v28.md`):

| | Base | v28 |
|---|---|---|
| Fuego libre, las dos zonas (140 incendios, 1.165 focos) | 76 % | 76 % (−0,3 [−2,5, +1,9]) |
| Fuego libre en Extremadura (16 incendios; base, la v27) | 75 % | 70 % (−4,9 [−10,6, −0,5]) |
| Fuego libre en la zona oeste (124 incendios; base, la v26) | 76 % | 77 % (+0,3 [−2,1, +2,7]) |
| Tamaño final, error típico frente a EFFIS: desarrollo / control / ampliación (Extremadura, frente a la v27) | ×19,9 / ×17,8 / ×49,5 | ×10,3 / ×8,4 / ×27,5 |
| Coincidencia mediana: desarrollo / control / ampliación | 0,392 / 0,397 / 0,257 | 0,409 / 0,422 / 0,271 |

- **Lo que cubre:**
  - Extremadura: los 89 incendios con ficha (82 en común con la v27);
  - zona oeste: los 613 que tenían la meteorología en caché, con 161 peticiones nuevas a Open-Meteo.
  - Las otras 586 fichas de la zona oeste no se han pasado nunca: pedirían meteorología nueva.
- **Balance de tres partes** (informativo, porque lo real lleva dentro la extinción):
  - en Extremadura, −0,49 [−2,75, +1,57]: la forma +1,34, los focos a ±3 h −6,16 y el tamaño +3,36;
  - en la zona oeste, +1,14 [+0,66, +1,62].
- **Dónde cambia** (fuego libre, las dos zonas):
  - pierde en la cola (−13,3), entre las 6 y las 12 h (−6,7) y de 5 a 10 km (−5,8);
  - gana de 24 a 48 h (+6,5) y de 48 a 72 h (+8,2), donde la v27 llegaba mucho antes de tiempo.

## 7. Comparación con los modelos de referencia (mismas entradas)

- **Qué se compara:** el mismo incendio, con exactamente las mismas entradas (combustible ya ajustado, relieve, barreras, viento y humedad del primer escenario), se simula con **pyretechnics**, una biblioteca de código abierto de Spatial Informatics Group (EPL-2.0) con la física de FARSITE/FlamMap (superficie) y ELMFIRE (con copas y focos secundarios). Es solo una regla de medida: no forma parte de Centinela.

- **Un error encontrado en la referencia** (25/10/2026):
  - **Qué hacía:** pyretechnics guarda la carga viva de los modelos de combustible 4, 5, 7 y 10 en el hueco de la hierba y la quema con la humedad de la hierba (30 % en verano) en lugar de la de la leña (60–80 %). Por eso corría de más en matorral y arbolado.
  - **Por qué es un error:** BehavePlus (la calculadora de referencia del Servicio Forestal de EE. UU.) usa la humedad leñosa, y las medidas de campo (Globe-LFMC) confirman que el matorral vivo en verano está al 50–80 %, nunca al 30 %.
  - **Corrección:** en nuestro script de llamada (`tests/ascuas/referencia/pyretech_run.py`).
  - **Resultado:** en terreno sintético, la velocidad de cabeza de Centinela y de pyretechnics **coincide en todos los combustibles sin arbolado** (razón 0,93–1,00). Solo quedan dos diferencias deliberadas: el abrigo del viento bajo los árboles y la anchura de la elipse.

- **Resultado en el banco** (Centinela v25, antes de corregir la elipse; frentes libres en todo el horizonte, 70 incendios, un escenario):

| | Centinela | FARSITE/FlamMap (corregido) | Diferencia | Antes de corregir: FARSITE / ELMFIRE |
|---|---|---|---|---|
| Extremadura (17) | 57 % | 66 % | −8,6 [−20,4, +0,8] | 67 % / 67 % |
| Zona oeste (53) | **79 %** | 72 % | **+6,2 [+1,7, +11,3]** | 73 % / 71 % |
| Las dos (70) | **73 %** | 71 % | +2,6 [−2,1, +7,4] | 72 % / 70 % |

  ELMFIRE corregido no se ha vuelto a pasar: antes de la corrección acertaba lo mismo que FARSITE o menos.

- **Lo que dice (v25, el mismo escenario):**
  - En conjunto, Centinela acierta como la referencia o algo más, y en los incendios nunca usados para ajustar (zona oeste) claramente más.
  - **La diferencia de noche sigue, y ahora se ve mejor.** De noche, FARSITE corregido acierta el 49 % y Centinela v25 el 26 % (todos los frentes libres nocturnos). Con la columna mandando, de noche, 39 % y 22 %. La v26 corrigió la mayor parte (apartado 6.6).
  - En los recorridos de más de 10 km, 37 % frente a 11 %.
  - Con viento flojo, 51 % frente a 38 %.
  - De día, Centinela gana: 73 % frente a 67 %.
- **Con la v26 y la medida de las primeras 24 h** (25/10/2026; página `/v3/motor.html`, «Frente a otros modelos»). Escenario: los 65 incendios de siempre con fuego libre en sus primeras 24 h (16 de Extremadura y 49 de la zona oeste), mismas entradas; cada incendio pesa igual; diferencias frente a la v26 de un escenario con su intervalo del 90 %:

| | Llegada a ±3 h | Extensión (coincidencia) |
|---|---|---|
| Centinela v26 (6 escenarios) | 86 % | 0,809 |
| **Centinela v26, un escenario** | **84 %** | **0,778** |
| Centinela v25, un escenario | 80 % (−4,0 [−7,3, −1,5]) | 0,711 (−6,7 [−9,2, −4,4]) |
| FARSITE/FlamMap (corregido) | 76 % (−7,9 [−13,3, −3,3]) | 0,722 (−5,5 [−8,5, −2,9]) |
| ELMFIRE (corregido) | 75 % | sin la pasada de extensión |

  Con las mismas entradas, la v26 de un escenario es la que más acierta en las dos medidas. De lo que simula en la zona de fuego libre, lo que se vio arder es igual en todos (84–85 %): la v26 no gana quemando de más, sino alcanzando más de lo que ardió.

- **Fuera de la muestra (25/10/2026).** La v26 se eligió mirando esos 65 incendios. Los incendios nuevos de la ampliación (regla fijada antes de calcular; `zonas.json`, «precision») nadie los había mirado. Primeros resultados, v26 con 6 escenarios:

| Incendios | N.º | Llegada a ±3 h | Extensión | Llega antes de tiempo (> 3 h) |
|---|---|---|---|---|
| Los de siempre | 65 | 86 % [80, 92] | 0,809 [0,763, 0,849] | 5 % |
| Nuevos de Portugal | 75 | 67 % [59, 75] | 0,825 [0,778, 0,866] | 20 % |
| Nuevos de España | 18 | 83 % [70, 95] | 0,819 [0,741, 0,890] | 10 % |
| Total | 158 | 77 % [72, 82] | 0,818 [0,788, 0,847] | 13 % |

  Los nuevos de España (Zamora 7, Ourense 5, Huelva 3, Madrid, Almería y Segovia 1) se pasaron con el combustible `fuel30_v3b.tif` (SIGPAC de sus provincias), las barreras con Galicia y corte a 27 h (`--horas_max 27`: comprobado en 16 incendios, no cambia la medida de las primeras 24 h). De los 212 incendios nuevos con algún foco potente, 93 cuentan en la medida: el banco puntúa cada sitio la primera vez que el satélite lo ve arder.

  La extensión se mantiene en todos los grupos (0,81–0,83). La llegada se mantiene en los nuevos de España, pero baja 19 puntos en los de Portugal, donde la v26 llega antes de tiempo en el 20 % de los frentes (en los de siempre, el 5 %). Para saber si esa caída es de la v26 o de la región, se pasaron las demás versiones y modelos en esos mismos incendios (apartado 7.1).

- **Por qué no era la fórmula:** con la misma fórmula de velocidad comprobada en terreno sintético, la diferencia nocturna tenía que estar en cómo avanza el fuego. Las sospechosas eran la anchura de la elipse (los flancos de pyretechnics iban al doble) y la hora de las tablas. Resuelto:
  - la elipse era un error de unidades nuestro, corregido en la v26 (apartado 6.6);
  - la hora más cercana de las tablas se midió y no aporta (documento 10 §3).

- **Para la presentación:** con las mismas entradas, Centinela acierta como los modelos de referencia de EE. UU. o algo más. Compararse en público está permitido (decidido el 23/10/2026) con cifras medidas con las mismas entradas o con características que tengan fuente, y sin criticar a nadie.

### 7.1 Las demás versiones y modelos en los incendios nuevos (26/10/2026)

- **Qué se hizo:** la v20, la v25 y la v26 (6 escenarios), la v25 y la v26 con un escenario y FARSITE corregido, en los 93 incendios nuevos que cuentan (75 de Portugal y 18 de España). Todas con el mismo código, las mismas capas (`corre.zona_del_incendio`), sin rejilla de viento y con el horizonte cortado a 27 h; la v26 se volvió a pasar en las mismas condiciones y reproduce exactamente sus cifras del 25/10. Pasadas `n24_v20`, `n24_v25`, `n24_v26`, `n24_v25uno`, `n24_v26uno` y `n24_far` en la zona oeste; unos 35 min con 10 procesos y 272 llamadas nuevas a Open-Meteo.
- **Medida:** la de siempre (fuego libre de las primeras 24 h, llegada a ±3 h y extensión, cada incendio pesa igual), con los mismos focos en todas las variantes. Ventaja de la v26 frente a cada una, en puntos (diferencia emparejada incendio a incendio, intervalo del 90 % remuestreando incendios):

| Comparación | Medida | Los 65 de siempre | Los 93 nuevos | Los 158 |
|---|---|---|---|---|
| v26 frente a v25 (6 escenarios) | Llegada | **+5,0** [+1,4, +9,3] | +0,8 [−3,8, +5,0] | +2,5 [−0,5, +5,5] |
| | Extensión | **+7,6** [+5,2, +10,1] | **+8,0** [+5,6, +10,6] | **+7,8** [+6,0, +9,6] |
| v26 frente a v20 (6 escenarios) | Llegada | **+12,4** [+6,8, +18,4] | +4,2 [−2,4, +10,7] | **+7,6** [+2,9, +12,2] |
| | Extensión | **+14,8** [+10,8, +19,1] | **+16,9** [+13,1, +21,1] | **+16,1** [+13,2, +19,1] |
| v26 frente a v25 (un escenario, mismas entradas) | Llegada | **+4,0** [+1,5, +7,4] | +0,4 [−4,1, +4,5] | +1,9 [−0,9, +4,8] |
| | Extensión | **+6,7** [+4,5, +9,2] | **+7,6** [+5,3, +10,0] | **+7,2** [+5,6, +8,9] |
| v26 frente a FARSITE (un escenario, mismas entradas) | Llegada | **+7,9** [+3,2, +13,2] | +1,3 [−3,9, +6,3] | **+4,0** [+0,3, +7,6] |
| | Extensión | **+5,5** [+2,9, +8,5] | **+6,3** [+3,8, +9,2] | **+6,0** [+4,1, +8,0] |

  En negrita, las diferencias cuyo intervalo no toca el 0.

- **Acierto de cada una en los 93 nuevos** (llegada a ±3 h / extensión / llega antes de tiempo / no llega): v20 66 % / 0,654 / 9 % / 16 %; v25 70 % / 0,744 / 12 % / 13 %; **v26 70 % / 0,823 / 18 % / 8 %**; v26 con un escenario 70 % / 0,806; v25 con un escenario 70 % / 0,730; FARSITE 69 % / 0,743. En los 75 de Portugal: v20 62 %, v25 67 %, v26 67 %, FARSITE 67 %.

- **Lo que dice:**
  1. **La caída de Portugal no es de la v26:** en esos 75 incendios todas las versiones y FARSITE aciertan lo mismo (62–68 %). Es la región o sus datos (combustible de la COSc, arranque, rumbo del viento; ver el informe `reports/Fuego libre con bajo acierto.md`, que explica por qué varios grupos de frentes se quedaban en torno al 43 % de acierto).
  2. **La ventaja en la extensión se mantiene fuera de la muestra,** frente a todas las variantes y con el mismo tamaño (+6 a +8 puntos frente a v25 y FARSITE, +17 frente a v20). Lo que simula y se vio arder es igual en todas (81–86 %): no gana quemando de más.
  3. **La ventaja en la llegada era en buena parte de la muestra.** En los incendios nuevos, la v26 llega igual que la v25 y que FARSITE (diferencias de 0–1 punto, con intervalos de ±5). Con los 158 juntos, sigue por delante de la v20 (+7,6) y de FARSITE (+4,0), y frente a la v25 el intervalo toca el 0 (+2,5 [−0,5, +5,5]).
  4. **La v26 cambia el tipo de fallo:** llega antes de tiempo más a menudo (18 % frente al 12 % de la v25 en los nuevos) y deja menos frentes sin alcanzar (8 % frente a 13 %). Con la elipse corregida el fuego se abre más, como debe. El informe de bajo acierto separa dos tipos de fallo:
     - **tipo A,** el adelanto del segundo día: el motor llega antes de tiempo porque el camino hasta el foco no estaba libre (el fuego pasó por un momento controlable, por ejemplo con extinción) y la noche simulada va demasiado rápida;
     - **tipo B,** lo contrario: llega tarde o nunca en las carreras extremas, porque falta física (columna, pavesas, copas) o falta viento en la entrada.
- **Para la presentación:** la cifra honesta de llegada con todos los frentes libres es la de los 158 incendios y la de los nuevos, no la de los 65 de siempre. Con la v26: 77 % [72, 82], 70 % y 86 %; con la v27: 78,4 %, 71 % y 88 % (recuadro del principio). La mejora de la v26 que se sostiene fuera de la muestra es la extensión. Se ve en la página `/v3/motor.html`, apartado «¿Se mantiene la ventaja fuera de la muestra?».

### 7.2 La v27: pavesas (26/10/2026)

- **Qué es:** focos secundarios por pavesas, con K = 0,1 (documento 07 §4).
- **Cómo se eligió K:** barrido de 0,02, 0,05, 0,1 y 0,2 en los 158 incendios con un escenario. Los cuatro aciertan casi lo mismo; K = 0,2 es inviable de cálculo.
- **Regla para adoptarla, escrita antes de la medida con 6 escenarios:** que la llegada con camino libre y la extensión mejoren con un intervalo por encima de 0, y que el control no baje más de 2 puntos. La llegada con todos los focos se informa, pero no decide: el sistema simula el fuego libre, el peor caso.
- **Resultado** (158 incendios, 6 escenarios, fuego libre de las primeras 24 h, cada incendio pesa igual, diferencia con la v26 e intervalo del 90 %):

| Focos | v26 | v27 | Diferencia |
|---|---|---|---|
| **Camino libre** (118 incendios) | 87,2 % | **91,4 %** | **+4,2 [+1,8, +7,1]** |
| Camino libre, de noche (50) | 73,2 % | 85,1 % | +11,9 [+5,2, +19,1] |
| Camino libre, a más de 5 km (29) | 45,7 % | 74,1 % | +28,4 [+16,1, +41,1] |
| Camino libre, de noche, a más de 5 km (22) | 41,4 % | 68,3 % | +26,9 [+12,6, +42,2] |
| **Extensión** (coincidencia) | 0,817 | **0,848** | **+3,1 [+1,9, +4,4]** |
| Control: lo simulado que se vio arder | 84,9 % | 85,1 % | igual |
| Todos los focos libres (informativo) | 76,8 % | 78,4 % | +1,6 [−0,3, +3,5] |

- **Fuera de la muestra:** en los 93 incendios nuevos, con camino libre, +5,2 [+1,7, +9,4] y extensión +2,3 [+1,2, +3,8]. En los 65 de siempre, +3,1 [+0,2, +7,0] y +4,1 [+1,9, +6,7].
- **Frente a FARSITE, con las mismas entradas** (31/10/2026; página `/v3/motor.html`, «Frente a otros modelos»). Escenario: un escenario, 158 incendios, fuego libre de las primeras 24 h, cada incendio pesa igual, intervalo del 90 %.
  - **Llegada:** 78,5 % frente a 72,0 %, +6,5 [+2,2, +10,9].
  - **Extensión:** 0,830 frente a 0,735, +9,5 [+7,0, +12,1].
  - **En los 93 nuevos,** la llegada empata (+2,4 [−3,1, +7,9]) y la extensión sigue por delante (+9,2 [+6,1, +12,8]).
  - **En los 65 de siempre,** +12,4 [+6,0, +19,4] y +9,9 [+6,0, +14,1].
  - **Con la v26 eran** +4,0 y +6,0 en los 158 (apartado 7.1).
  - **Hasta el 31/10 la página comparaba los modelos en 131 incendios.** Emparejaba por la longitud de la lista de focos, y la pasada de la v27 con un escenario, cortada a 27 h, dejaba fuera 27 de los 65 de siempre: con 38, frente a FARSITE salía +17,3. Ahora empareja por foco (posición, hora y sensor), como `compara_l24.py` y la skill.
- **Lo que hace:** las carreras largas dejan de llegar tarde. A más de 5 km, los frentes tarde pasan del 35 % al 9 % y los que nunca llegan, del 14 % al 8 %. Los que llegan antes de tiempo suben un poco (del 5 % al 9 %), sin quemar de más en la zona de fuego libre.
- **Con todos los focos sube poco,** porque en los caminos que frenaron los medios el motor ahora llega aún antes (adelantos del 13 % al 15 %). Es lo esperable en un simulador del fuego libre.
- **De noche, la v27 puede ir tarde o pronto según dónde se mire:**
  - por incendio, con camino libre, acierta el 85 % de noche (tabla de arriba); lo que queda son sobre todo frentes con la columna mandando;
  - contando foco a foco en los incendios largos, va **rápida**: en los 34 incendios de España y Extremadura con focos de camino libre de la calibración (un escenario), el 62 % de los focos nocturnos de camino libre llegan antes de tiempo (`docs/calibracion_pesos.md` §5.1);
  - con todos los focos y en las versiones anteriores, lo que dominaba de noche era llegar tarde (apartados 6.3 y 6.6).
- **Comprobaciones:**
  - el motor tal como arranca reproduce la pasada medida y, con `CENTINELA_PAVESAS=0`, la v26;
  - pruebas del núcleo, 0 fallos;
  - 16 llamadas nuevas a Open-Meteo.

## 8. Tiempo de cálculo

**Medido con la v25.** 8 incendios de Extremadura de tamaños repartidos, de uno en uno, limitado a 8 núcleos sin tarjeta gráfica (como el servidor), WindNinja sin caché (como un incendio nuevo), 6 escenarios:

| | Mediana | Máximo (Navaconcejo, 17.317 ha) |
|---|---|---|
| v20 | 3 s | 29 s |
| **v25** (la v26 no añade cálculo; sus fuegos, más anchos, recorren algo más de rejilla) | **28 s** | **4 min 14 s** |
| de ello, WindNinja | 24 s | 3 min 39 s |

Casi todo el tiempo de la v25 es WindNinja, que solo depende del relieve y se puede precalcular para toda la región. La propagación en sí tarda segundos.

## 9. Lo que el banco no puede decir (honestidad)

- **El tiempo meteorológico del banco es mejor que el de un incendio real.** Las previsiones archivadas encadenan las primeras horas de cada pasada de los modelos: se parecen a lo que pasó. En un incendio real se usa la previsión que hay en ese momento.
- **Los focos del satélite son pocos.** Los satélites polares (VIIRS y MODIS) pasan unas pocas veces al día, de día y de noche, con huecos por nubes y humo. La llegada se mide en intervalos de varias horas, no al minuto.
- **El tamaño final lleva la extinción dentro,** y los flancos reales también. Por eso el veredicto es el fuego libre.
- **La extensión solo se mide cerca de los frentes libres** (a menos de 1 km; §4). Medido el 31/10/2026 en las pasadas de 24 h (158 incendios, 6 escenarios), en avance libre, sin contar con la extinción:
  - esa zona (mediana de 925 ha) es el 3 % de lo que quema la v27 al final de la pasada (35.228 ha; con la v20, el 16 %);
  - dentro de ella, lo simulado que se vio arder está en el 92–94 % en todas las versiones. Por eso la nota solo sube llegando a más: de la v20 a la v27 pasa de 0,66 a 0,85, mientras lo simulado pasa de ×3,0 a ×17,7 el perímetro final de EFFIS;
  - lo quemado de más no se ve, y las ventajas en extensión sobre la v20, la v25 y FARSITE van de la mano de un fuego más grande.

  Propuesta de medida: `tests/ascuas/banco/informes/lo_que_ve_la_regla.md`.
- **Muestra:** 158 incendios con fuego libre en sus primeras 24 h (118 con focos de camino libre). Los intervalos del 90 % son de unos ±3 puntos en las diferencias entre versiones y de unos ±5 en el acierto de una versión: las diferencias de 1–2 puntos no se pueden distinguir.

## Preguntas que suelen hacer

- **«¿Habéis ajustado el motor a vuestros propios incendios?»** No en lo que decide. El matorral se corrigió con fuegos experimentales externos, y los 93 incendios nuevos de la ampliación del 25/10/2026 nadie los miró al elegir versión. En ellos, la v27 mejora a la v26 con camino libre +5,2 [+1,7, +9,4] y en extensión +2,3 [+1,2, +3,8] (apartado 7.2). Con todos los frentes libres se acierta menos en los nuevos (71 % frente al 88 % de los de siempre, v27, 6 escenarios), sobre todo por los caminos que frenaron los medios en Portugal (documento 10 §1.1).
- **«¿No cambiasteis la regla para que saliera la v25?»** La regla del fuego libre se fijó el 24/10/2026, y la v25 se confirmó después con 53 incendios nuevos de la zona oeste. Con Extremadura sola la mejora era +2,6 [0, +6]; con las dos zonas, +4,9 [+2,0, +8,3]. Es robusto al umbral (50, 100 o 200 MW).
- **«¿Por qué no medís con el perímetro final, como todo el mundo?»** Se mide también (forma, AUC, tamaño), pero el perímetro final mezcla la física con el trabajo de los bomberos. Para mejorar la física hay que medirla donde no hubo bomberos que la cambiaran.
