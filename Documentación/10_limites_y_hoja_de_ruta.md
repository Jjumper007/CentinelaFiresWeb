# 10 · Límites conocidos y hoja de ruta

**En una frase:** la v27 llega a tiempo (±3 h) al 92 % de los frentes libres con camino libre de las primeras 24 h (117 incendios, 6 escenarios; 91 % en 118 antes de corregir las etiquetas del camino el 30/10/2026), y lo que falta (frentes con la columna mandando, segundo día y caminos frenados por los medios) se ataca primero con física y datos, luego con una IA de corrección entrenada sin sesgo y, como ampliación, con la atmósfera acoplada al fuego.

- **Lo que ya se corrigió:** la v26 corrigió la elipse y la v27 añadió las pavesas, que cerraron buena parte del fallo de las carreras largas nocturnas.
- **Lo que queda:** los frentes con la columna mandando; la llegada a partir del primer día, que mezcla la física con el ataque de los bomberos a los flancos; y los adelantos en los caminos que frenaron los medios.

```mermaid
flowchart LR
    HOY["v27 hoy<br/>92 % de frentes libres a ±3 h<br/>con camino libre (primeras 24 h)"] --> F1["1 · Física<br/>viento nocturno, humedad viva,<br/>extinción con la elipse corregida"]
    F1 --> F2["2 · Más datos sin sesgo<br/>horas de llegada de medios,<br/>Pedrógão, LiDAR"]
    F2 --> F3["3 · IA de corrección<br/>factor de velocidad<br/>entrenado con fuego libre"]
    F3 --> F4["4 · Probabilidad calibrada<br/>diagrama de fiabilidad"]
    F2 --> F5["5 · Piloto de atmósfera acoplada<br/>incendios con la columna mandando"]
    F3 --> F6["6 · Planes de ataque<br/>(sobre el modelo de fuego libre)"]
```

## 1. Límites conocidos

| Límite | Qué pasa | Cifra | Qué se va a hacer |
|---|---|---|---|
| **A partir de las 24 h** | Con la elipse corregida, el fuego libre simulado llega antes de tiempo a los frentes del segundo y tercer día. Lo más probable: en la realidad los bomberos frenaron antes los flancos por donde pasó el fuego, aunque el frente fuera «libre» cuando lo vio el satélite | Frentes libres a 24–72 h: del 37 % (v25) al 14 % (v26); primeras 24 h: del 70 % al 79 % | Volver a medir la extinción en los flancos con la elipse corregida; datos de llegada de los medios |
| **Fuera de la muestra, la llegada no mejora** | En los 93 incendios nuevos que nadie miró al elegir la v26, la v26 llega a tiempo igual que la v25 y que FARSITE; su ventaja en la llegada se ve solo en los 65 con los que se eligió. La extensión sí mejora igual en los nuevos | Llegada en los nuevos: v26 70 %, v25 70 %, FARSITE 69 %; extensión 0,823 frente a 0,744 y 0,743 (documento 09 §7.1). La v27 sí mejora la llegada en los nuevos: con camino libre, +5,2 [+1,7, +9,4] sobre la v26 (09 §7.2) | Medir cada cambio también en los nuevos; separar en Portugal los adelantos del segundo día (informe del 43 %) |
| **Portugal** | En los 75 incendios nuevos de Portugal aciertan menos todas las versiones y FARSITE, no solo la v26; la v26 llega antes de tiempo en el 20 % de los frentes | Llegada 62–68 % según la versión, frente al 83–86 % de los nuevos de España | Comprobaciones del informe del 43 %: arranque, rumbo del viento, eucalipto en la COSc, cicatrices de incendios recientes |
| **La noche** | El fallo nocturno eran sobre todo las carreras largas con viento. La v26 mejoró mucho (con un escenario, del 26 % al 44 %) y la v27 (pavesas) cerró buena parte: con camino libre, de noche, del 73 % al 85 % por incendio, y a más de 5 km del 41 % al 68 % | Sigue por debajo del día (91 % con camino libre) | Apartado 2 |
| **Fuego de copas** | Implementado, en prueba: no entra en la propagación (las pavesas sí desde la v27). En Portugal, el eucalipto (modelo 6 con la COSc) no puede pasar a copas | ELMFIRE, que lo tiene, no acertó más (antes de la v26) | Repetir sobre la v27; dar dosel al eucalipto |
| **Mapa de combustible** | Sin validación de campo propia; relieve con arbolado (GLO-30 es de superficie) | — | LiDAR del PNOA (terreno, altura del matorral y del arbolado) |
| **Cortafuegos** | Hasta la v27 no estaban en las barreras: unos 1.600 km sin pista en el recuadro de Extremadura, solo los que tiene OpenStreetMap | Con los de OpenStreetMap al 20 % (`CENTINELA_CORTAFUEGOS=20`, doc. 02 §4): no cambia nada medible en el fuego libre de 24 h (llegada −0,02 [−0,04, 0,00] en los 158 incendios, frente a la v27 al mismo horizonte). No se adopta (§3) | Pedir la capa oficial del INFOEX en la Fase 0; detectar los que falten con Sentinel-2; después del martes, que una vía pare el fuego según su anchura y la llama (regla de Byram) |
| **Condiciones suaves** | Con viento flojo o combustible húmedo el motor corre de más. En Robledo (30/10/2026 a las 16:00, sin incendio real) da 12.492 ha a 24 h. El banco de la regla no lo ve, porque solo puntúa frentes libres | v27 en 82 incendios de Extremadura, todo el horizonte: los focos suaves llegan más de 3 h antes en el 38,6 %, y los 28 incendios suaves acaban en ×23,1 el tamaño real (lleva dentro la extinción). La v25 daba ×8,2 | Ronda 1 (pavesas con umbral, memoria por edad, cortafuegos): no lo corrige (§3). Ronda 2 el 31/10: generador por celda, aceleración de los focos y matorral solo hacia la cabeza. Pista sin medir: el otoño (§3, nota). La elipse de la v26, medida el 31/10 (§3, nota): pone casi la mitad del tamaño, y el grueso del «pronto» está después de las 24 h, con medios en la realidad |
| **Meteorología** | Modelos de 1,5–25 km: no resuelven los vientos de valle nocturnos; el banco usa previsiones archivadas, mejores que las reales | — | Comparar con estaciones; segundo proveedor |
| **Probabilidad** | Es el acuerdo de 6 escenarios, todavía no calibrada | Cobertura y CRPS se miden en el banco | Calibración con diagrama de fiabilidad |
| **Tiempo** | WindNinja en frío: hasta 4 min en incendios grandes | Mediana de 28 s (medido con la v25, 6 escenarios, 8 núcleos) | Precalcular WindNinja para la región |
| **Despliegue** | WindNinja corre como programa de Windows desde WSL; el servidor es Linux | — | Compilar WindNinja para Linux |

### 1.1 Margen de mejora por grupo de incendios (26/10/2026)

Llegada a ±3 h de la v26 (6 escenarios) en los frentes libres de las primeras 24 h, con cada incendio pesando igual. Se separan los focos de **camino libre** (el fuego llegó sin pasar por un momento controlable; `docs/calibracion_pesos.md` §2.2) de los **dudosos**:

| Incendios | Con todos los focos | Solo camino libre | Dudosos | Margen del modelo (camino libre) |
|---|---|---|---|---|
| Los 65 de siempre | 86 % | 89 % (56 incendios) | 69 % | 11 puntos: tarde 7, antes de tiempo 2, no llega 1 |
| Nuevos de Portugal (75) | 67 % | 83 % (49) | 40 % (44 puntos antes de tiempo) | 17 puntos: tarde 8, no llega 5, antes de tiempo 4 |
| Nuevos de España (18) | 83 % | 95 % (13) | 54 % | 5 puntos (pocos incendios) |
| Los 93 nuevos | 70 % | 86 % (62) | 42 % | 15 puntos |
| **Total (158)** | **77 %** | **87 % (118)** | **49 %** | **13 puntos: tarde 7, no llega 3, antes de tiempo 3** |

- **La caída fuera de la muestra es casi toda de caminos frenados.** Con todos los focos, los nuevos van 16 puntos por debajo de los de siempre (70 % frente a 86 %). Con camino libre la distancia es de solo 4 puntos (86 % frente a 89 %). En Portugal, 26 de los 75 incendios no tienen ningún foco de camino libre, y sus focos dudosos llegan antes de tiempo en 44 puntos de cada 100. Ese error no se arregla con física ni con cálculo: se aparta de la medida con los datos de llegada de los medios (ICNF).
- **Ojo con la comparación:** con camino libre el acierto sube también por cómo se mide. Los focos de la primera pasada (el 80 % de los de camino libre) no pueden salir antes de tiempo. En los de siempre esa subida es de 3 puntos (del 86 % al 89 %), y una parte de la de los nuevos es igual de estructural.
- **El margen que sí es del modelo es sobre todo llegar tarde o no llegar,** y es mayor en Portugal (13 de sus 17 puntos). Los fallos cercanos, de 3 a 6 h, son unos 4 puntos en el total y 5–6 en Portugal: es lo que más puede recoger la calibración de pesos. El resto son carreras extremas que piden física nueva (documento 13 §3).
- **Estimación, sin medir:** con la calibración y la física de las carreras, de +3 a +8 puntos con camino libre (del 87 % a un 90–95 %; en Portugal, del 83 % a un 86–91 %). En la cifra con todos los focos, del 77 % a un 80–84 %. El techo práctico, por la frecuencia de los satélites y el error de la meteorología prevista, rondaría el 92–95 % con camino libre.

## 2. La noche: lo que sabemos

**Dónde falla de noche (26/10/2026).** Fuego libre de las primeras 24 h, focos de camino libre, v26 con 6 escenarios, por foco:
- **De día** acierta el 88 % (614 focos); **de noche**, el 43 % (253 focos en 50 incendios), con un 25 % de tarde y un 25 % que nunca llegan.
- **El fallo nocturno es de las carreras largas, no de la noche en sí:**
  - a menos de 5 km del inicio, de noche se acierta el **94 %** (66 focos);
  - a más de 5 km, el **26 %** (187 focos en 22 incendios), con un 33 % tarde y un 33 % que nunca llegan.
- **Es peor con viento que en calma:** con 3 m/s o más, el 41 % (37 % no llegan); con menos de 3 m/s, el 48 %.
- **Con mucha potencia** (FRP de 500 MW o más, la columna probablemente mandando), el 32 %.
- **El combustible pesa poco:** pasto 43 %, matorral 39 %, arbolado 59 %. La humedad del fino también: por encima del 8 %, el 38 %; por debajo, el 45 %.
- **Lo que apunta:** carreras nocturnas intensas y con viento que el motor no alcanza. Es el terreno de las pavesas, el paso a copas y el régimen de columna, más que de la humedad nocturna.
- **Con las pavesas (v27, 26/10/2026),** por incendio, con camino libre y 6 escenarios:
  - de noche, del 73 % al 85 %;
  - de noche y a más de 5 km, del 41 % al 68 %; los frentes tarde, del 35 % al 13 %, y los que nunca llegan, del 17 % al 7 %.
  - Lo que queda son sobre todo los frentes con la columna mandando. Siguientes candidatos: el paso a copas sobre la v27 y el régimen de columna.

1. **No es la fórmula.** La velocidad de Rothermel de Centinela coincide con la tabla publicada (Anderson 1982) y, con las mismas entradas, con la de pyretechnics en todos los combustibles sin arbolado (documento 06).
2. **Gran parte era la elipse, y está corregida en la v26.** El motor pasaba el viento a la fórmula de Anderson en mi/h en lugar de m/s, y los fuegos salían demasiado estrechos (documento 07). Con un escenario, en todos los frentes libres nocturnos (70 incendios, todo el horizonte), el acierto pasó del 26 % (v25) al 44 % (v26); FARSITE, con la humedad del matorral ya corregida en pyretechnics, acierta el 49 % en esa misma medida.
3. **Las piezas propias no frenan.** Quitar una a una WindNinja, el abrigo del arbolado o el viento efectivo no cambia el resultado. El matorral empírico ayuda: quitarlo resta 3,0 puntos [−5,5, −1,0] (v25, un escenario, 70 incendios; documento 09 §6.5) y, con la elipse corregida, 4,9 en los 17 de Extremadura (intervalo [−16,7, +1,7], que toca el 0).
4. **Lo que queda lo comparten todos los motores sin atmósfera.** De noche, el 60 % de los frentes libres tienen la columna mandando (mucha potencia, viento flojo; v25, 70 incendios). Ahí FARSITE también falla mucho: con la humedad del matorral corregida acierta el 39 % (Centinela v25, el 22 %); antes de esa corrección, los dos se quedaban en el 33 % (documento 09 §6.4). Hay dos explicaciones posibles, que hay que separar:
   - **el viento real de noche es más fuerte que el del modelo** (vientos de ladera y de valle, chorros nocturnos de pocos cientos de metros): se comprueba con las estaciones de AEMET e IPMA en las noches de los incendios;
   - **el fuego crea su propio viento** (la columna aspira aire hacia el frente): eso solo lo ve un modelo acoplado fuego-atmósfera.
5. **El combustible vivo.** La humedad viva mínima que supone el motor (60 %) es algo alta para los días de incendio, cuando las medidas de campo dan un 50–60 % en el matorral (documento 04).

## 3. Lo que se probó y no funcionó (con cifras)

| Probado | Resultado | Por qué no se adopta |
|---|---|---|
| Cinturón térmico (ladera más templada de noche) | −0,06 [−0,26, +0,10] | Neutro: el combustible nocturno está lejos de su humedad de extinción |
| Extinción típica (medios por longitud de llama) | Tamaño final de ×7,1 a ×2,3, pero frentes libres del 57 % al 30 % | Medido con la elipse equivocada (v25). Hay que repetirlo con la v27: el ataque a los flancos puede ser ahora realista |
| Hora más cercana en las tablas | −0,77 [−1,45, −0,19]; con un escenario, +1,3 sin efecto de noche | Más correcta, pero no aporta. Pendiente de repetir sobre la v27 |
| Saltos medidos sobre la ladera | −0,32 | Misma razón |
| Fino muerto con retardo de 1 h | +0,04 | Neutro |
| Humedad viva por clases de NDMI (Sentinel-2) | No mejoró los incendios de 2026 | Se enseña como información |
| Secado al sol según el sol real | −0,1 | Sin efecto: un punto de humedad como mucho |
| Sin abrigo del viento bajo los árboles | +0,8 [0, +1,8] | Menos realista: no se adopta por una mejora tan pequeña |
| MicroMet frente a WindNinja | WindNinja neutro (−0,06) | Se adoptó WindNinja por ser más físico |
| Matorral empírico bajo arbolado (modelos 7 y 10) | Sobre la v25, +2,5 [+0,4, +5,4] | Multiplica la velocidad hasta ×4 bajo el arbolado, con fuegos experimentales de matorral sin árboles: compensaba el error de la elipse. Aparcado; se vuelve a medir sobre la v27 si hace falta |
| Sin viento efectivo, o sin escenario de rachas, sobre la elipse corregida | +0,6 y +1,0 frente a la v25 (la elipse sola, +1,4) | No aportan sobre la elipse corregida: se mantienen las dos piezas físicas |
| Tope del factor del matorral en ×2 en lugar de ×4 | −0,4 (un escenario) | Neutro |
| Viento que crea el propio incendio: aspiración del frente, potencial pirogénico (26/10/2026) | En 13 incendios, un escenario: llegadas más tarde (mediana +0,1 a +1,8 h); Navalacruz del 76 % al 81 % de focos tarde o sin llegar y Tábara del 43 % al 50 %; extensión menor | La aspiración del frente frena las cabezas llevadas por el viento y no acelera las carreras nocturnas que el motor no alcanza. Lo que falta es el régimen de columna. Queda implementado y apagado (documento 05 §6) |
| Pavesas con umbral de viento (`CENTINELA_PAVESAS_VIENTO=2,5`: rampa de 0 a 1 entre 2 y 5 m/s a 20 pies; 30/10/2026) | Frente a la v27 al mismo horizonte (corregido el 31/10): llegada +0,34 [−0,10, +0,84]; extensión −0,28 [−0,50, −0,10]; nota más baja 68,62 %. Exceso: focos suaves «pronto» del 38,6 % al 37,5 %, tamaño de ×23,1 a ×21,8. Robledo −39 % | Baja Robledo, pero no el exceso del banco (−3 % y −6 %, frente al −20 % pedido) y empeora algo la extensión del fuego libre. Apagado |
| Memoria de incendios por edad (`CENTINELA_MEMORIA=edad`; 30/10/2026) | Al mismo horizonte (corregido el 31/10): llegada +0,20 [−0,25, +0,81]; extensión −0,08 [−0,25, +0,10]; nuevos de Portugal del 68,41 % al 68,07 %. Robledo −3 % | Baja la nota más baja y apenas cambia Robledo: el fuego rodea lo recién quemado. Apagado |
| Cortafuegos de OpenStreetMap al 20 % (`CENTINELA_CORTAFUEGOS=20`; 30/10/2026) | Al mismo horizonte: llegada −0,02 [−0,04, 0,00]; los 65 de siempre 0,00. Robledo −0,2 %. El −0,44 y el −1,03 que se dieron el 30/10 eran el horizonte de la base, no los cortafuegos (corregido el 31/10) | No cambia nada medible en el fuego libre de 24 h. Con un porcentaje fijo, el cortafuegos solo frena. Apagado |
| Aceleración de los focos (`CENTINELA_ACEL=0.115`; 31/10/2026) | Lo quemado en 24 h −9,1 %; llegada +0,09 frente a la v27 al mismo horizonte; extensión −0,47 [−0,77, −0,20]; nota más baja 68,11 %. Exceso −1 % y −3 %; Robledo −3 % | Recorta poco y no pasa la prueba de cordura (×3,34). Es física nueva: fuera con la estrategia regresiva. Apagado |
| Pavesas con la intensidad del frente que llega (`CENTINELA_PAVESAS_I=llegada`; 31/10/2026) | Lo quemado en 24 h −10,7 %; llegada +0,23; extensión −0,97 [−1,91, −0,26]; nota más baja 68,36 %. Exceso −3 % y −3 %; Robledo −1 % | Más físico que la v27 y mantiene la llegada, pero recorta poco. Toca una pieza que ya existe: sigue en juego. Apagado |
| Matorral solo hacia la cabeza (`CENTINELA_MATORRAL_FORMA=cabeza`; 31/10/2026) | Lo quemado en 24 h −17,1 %; llegada −0,27; camino libre −1,59 [−3,84, +0,20]; extensión −0,74; nota más baja 68,02 %. Exceso −0,5 % y −8 %; Robledo −23 % | La pieza sola que más recorta. Toca una pieza que ya existe: sigue en juego. Apagado |
| Elipse de Alexander (`CENTINELA_ELIPSE=alexander`; 31/10/2026) | Lo quemado en 24 h −16,6 %; llegada −1,34 [−2,41, −0,32]; camino libre −1,76; extensión −2,12. Robledo +21 % | Con poco viento es más redonda y agranda los incendios suaves. Peor en todo. Apagado |
| Propagación sostenida, Cruz et al. 2013 en forma suave (`CENTINELA_MATORRAL_UMBRAL`; 31/10/2026) | Lo quemado en 24 h −30,6 % [−43,6, −17,2]; llegada −1,46; extensión −3,07 [−5,15, −1,28]; los nuevos de España −4,5. Exceso −1 % y −10 %; Robledo −68 % | Coeficientes de un matorral australiano y efecto muy desigual entre incendios. Física nueva: fuera. Apagado |
| Aceleración, intensidad que llega y matorral hacia la cabeza, juntas (31/10/2026) | Lo quemado en 24 h −31,8 %: de ×11,3 a ×7,6 el perímetro final de EFFIS (a todo el horizonte, de ×29,5 a ×25,3). Llegada +0,13; camino libre −1,93 [−4,22, −0,05]; extensión −2,03; nota más baja 68,98 %. Exceso −11 % y −13 %; Robledo −37 % | La mejor combinación, pero pierde con camino libre y en la extensión, y no llega al −20 % del exceso. Apagado |
| Saltos sobre la ladera y hora real con `humedad_1h`, en la estrategia regresiva (31/10/2026) | Lo quemado en 24 h −0,2 % y −1,1 % frente a la v27 al mismo horizonte; llegada +0,2 [−0,2, +0,9] y +0,2 [−0,9, +1,7] | Son más correctas, pero no recortan el tamaño: siguen fuera. Las palancas que sí recortan, en el documento 09 §6.8 |
| Las tres juntas (30/10/2026) | Al mismo horizonte (corregido el 31/10): llegada +0,20 [−0,25, +0,70]; extensión −0,47 [−0,72, −0,24]; nota más baja 68,38 %. Exceso: «pronto» 37,9 %, tamaño ×21,7. Robledo −48 % | Como las pavesas solas: no baja el exceso del banco |

**Las cuatro últimas filas** se midieron el 30/10/2026 con el criterio fijado antes de ver resultados (`PENDIENTE.md`). Los escenarios:
- **Llegada y extensión:** fuego libre de las primeras 24 h, 158 incendios, 6 escenarios, diferencia con la v27 e intervalo del 90 %.
- **Exceso:** `exceso.py` en 82 incendios de Extremadura, todo el horizonte.
- **Robledo:** 24 h, con la misma previsión.

El informe es `tests/ascuas/banco/informes/ronda1_suaves_veredicto.md`.

**Lo que dicen.** Las tres piezas actúan en Robledo, pero en el banco el exceso apenas se mueve. Y en el fuego libre recortar la propagación empeora un poco la extensión.

**Nota, el otoño (pista sin medir).** Robledo es de finales de octubre, y el banco es casi todo de verano. Para el motor, octubre es verano:
- **los pastos** (1, 3 y el pasto disperso, 21) son solo combustible muerto, sin nada que represente el rebrote de otoño. A las 6 h, en Robledo, más de la mitad de lo quemado era pasto disperso (54–63 % según la tanda), sobre todo la cicatriz de Pinofranqueado. Quitarla con la memoria por edad apenas cambió las 24 h (−3 %): el fuego la rodea por el jaral;
- **en el matorral** (4, 5 y 6), la cabeza va a la velocidad del modelo empírico (documento 06), que depende del viento, del fino muerto y de la altura, pero no de la humedad viva.
  - Subir la leñosa del 85 % al 104 % (con un Drought Code de otoño) no frenó Robledo: 14.422 ha frente a 13.197.
  - Con 1,5 m/s y el fino al 10 %, ese modelo da a un jaral unos 8,6 m/min.

**Nota, la elipse y las pavesas (medido el 31/10/2026).** Pasada `e_sinpav`: la v27 sin pavesas, que es la v26, en 82 incendios de Extremadura, todo el horizonte y 6 escenarios. Informe: `tests/ascuas/banco/informes/elipse_y_pavesas_exceso.md`.
- **El tamaño de los 28 incendios suaves se reparte casi a medias:** ×8,2 el real con la v25, ×15,4 con la elipse de la v26 y ×23,1 con las pavesas de la v27.
- **El grueso del «pronto» está después de las 24 h,** cuando los incendios reales tenían medios encima. Ahí la v26 y la v27 llegan antes en el 94 % y en casi el 100 % de los focos. Los focos suaves de después de 24 h llegan pronto incluso con la v25 (92 %).
- **En las primeras 24 h, la v27 es la que más acierta, también en los focos suaves.** Con cada incendio pesando igual, el acierto a ±3 h pasa del 62,3 % (v25) al 79,5 %. La elipse y las pavesas añaden +3 y +4 puntos de «pronto».

**Nota, forma y tamaño del fuego libre (31/10/2026).** Informes: `tests/ascuas/forma/informe_forma.md`, `tests/ascuas/banco/informes/tamano_versiones.md` y `reports/Reducción del área quemada por extinción.md`.
- **Más redondo que lo real:** en 7 de 8 incendios grandes del banco, el perímetro real es más alargado que lo que simula la v27 en 24 h. La elipse de Anderson con el viento a media llama queda por debajo de la relación de los incendios reales (Alexander 1985) cuando el viento es moderado o fuerte (documento 07 §1).
- **Mucho más grande que lo real.** Escenario: 82 incendios de Extremadura, lo simulado al final de lo que duró el real (nunca menos de 24 h), frente a EFFIS.
  - **De mediana:** la v20 daba ×10,6 y la v27 da ×29,5. FARSITE, con las mismas entradas, ×16,2.
  - **En los 23 incendios de 1.000 ha o más,** que escaparon al ataque inicial: v20 ×4,2, v27 ×19,1 y FARSITE ×8,5.
  - **A escala regional, la extinción explica de 1,4 a 4 veces.** Lo demás es del motor: sobre todo la elipse de la v26 (×1,8) y las pavesas (×1,2; sin ellas, en tres incendios grandes, un 34–69 % menos a 24 h).
- **Por qué entró:** la regla de adopción no ve quemar de más lejos de los focos libres. Antes de seguir, hay que añadirle una medida del exceso de tamaño (`PENDIENTE.md`; decide Juan).

**Nota, la estrategia regresiva (31/10/2026).** Informe: `tests/ascuas/banco/informes/estrategia_regresiva.md`; documento 09 §6.8.
- **La finalista** junta la elipse ×2, el matorral hacia la cabeza y sin viento efectivo, y las pavesas con la intensidad del frente que llega y solo con viento (`rc_fis`). Todo existía.
- **El tamaño baja:**
  - en las primeras 24 h, de ×11,3 a ×4,5;
  - a todo el horizonte en los 82 de Extremadura, de ×29,5 a ×17,1, como FARSITE (×16,2). En los de 1.000 ha o más, ×9,1, frente a ×8,5 de FARSITE.
- **Pasa el exceso de Juan Carlos** («pronto» −21,5 %, tamaño −48,7 %), Robledo (−76 %) y la cordura (×1,00).
- **El límite es que el acierto baja:**
  - camino libre −5,8 [−8,9, −2,8] y llegada −1,2 [−3,4, +1,1];
  - casi todo de noche, entre las 6 y las 12 h desde el inicio, donde el 49 % de los focos se queda sin llegar.
- **Por qué:** lo que la v27 hace de más es llegar antes de tiempo pasadas 12 h, y las palancas que ya existen frenan igual a todas horas. Quitar el exceso sin perder acierto pediría física nueva que frene solo lo que se acumula. Eso queda fuera de la estrategia regresiva.

**Nota, por qué el fuego simulado no se para (01/11/2026).** Informe: `tests/ascuas/banco/informes/por_que_no_se_para.md`.
- **El fuego libre simulado no se apaga:** de 27 a 72 h el área se multiplica por 3,1 (42 incendios, v28); crece como $t^{1{,}3}$. Lo único que da velocidad cero en el núcleo es la humedad de extinción de Rothermel, y de noche el fino muerto está al 5,4 % de mediana (35 incendios): solo el pasto la alcanza, una de cada cuatro noches.
- **El paisaje no paró los incendios reales:** en los 60 m de fuera del perímetro final de EFFIS hay combustible en el 97 % del borde (56 incendios); el 2–3 % restante es agua, urbano o regadío. Los pararon los medios o el tiempo. FARSITE con las mismas entradas tampoco se para (×16,2).
- **Lo que creo:** en estas condiciones, un fuego libre no se para en uno, dos ni tres días. Por eso no hay pieza física que lo pare sin quitar focos de la primera noche: la ventana diaria de quema de FARSITE y FSim costaría hasta 9 puntos de llegada (390 de 1.306 focos libres son de noche).
- **La salida, como en la literatura:** una capa de contención aparte sobre la salida libre (Finney et al. 2025; Albini y Chase 1980 con rendimientos de INFOEX), que no toca la física ni la llegada, y enseñar el fuego libre hasta 24 h, donde está validado. Decide Juan.

## 4. Hoja de ruta

**Revisión estructural (30/10/2026, propuesta, sin adoptar):** `reports/Revisión estructural del motor.md`.
- **El banco no ve lo quemado de más.** Solo puntúa focos libres dentro del perímetro real, y el 73 % de los de camino libre (613 de 837) no pueden llegar antes de tiempo. Por eso todo lo que acelera el fuego entra y nada lo saca.
- **El factor del matorral multiplica toda la velocidad base,** no solo la cabeza, y con ella la intensidad y las pavesas.
- **No hay umbral de «no se sostiene»** ni estación.
- **Propone:**
  - arreglar primero la medida, con un operador de observación del satélite que cuente también los píxeles sin detección;
  - quitar piezas antes de añadir (estudio de ablación);
  - y después, el umbral de propagación y la estación.

### 4.1 Física (semanas)

- Comparar el viento nocturno de los modelos con el de las estaciones en las noches del banco.
- Medir con el banco la humedad viva mínima del 50 % (respaldada por Globe-LFMC).
- Volver a medir la extinción en los flancos y la cola (`CENTINELA_EXTINCION` con la cabeza sin atacar) con la elipse corregida: puede explicar la llegada antes de tiempo a partir de las 24 h y acercar el tamaño final al real, dejando aparte la física del fuego libre.
- Comprobar la anchura de la elipse corregida con fuegos experimentales (flancos sin extinción).

### 4.2 Más datos sin sesgo

- **Horas de llegada de los medios** y perímetros por horas de incendios pasados (EGIF, Junta, ICNF). Lo que arde antes de que lleguen es fuego libre: sería la mejor etiqueta posible.
- **PT-FireSprd:** 80 incendios portugueses con la progresión reconstruida.
- **Pedrógão Grande (2017):** no está en el banco. Hay una simulación con atmósfera acoplada publicada (Couto y otros 2024) con la que compararse.
- **LiDAR del PNOA:** terreno desnudo, altura del matorral y del arbolado.

### 4.3 IA de corrección encima de la física

Plan detallado en `docs/plan_ia_correccion.md`.

- **Qué es:** un factor que multiplica la velocidad de Rothermel según las condiciones (hora, combustible, viento, humedad…). Aprende en qué condiciones la física se equivoca de forma sistemática. No sustituye a la física: la forma, las barreras y el relieve siguen saliendo del motor.
- **Se entrena solo con fuego libre.** Con todos los focos aprendería a frenarse donde hubo bomberos.
- **Validación:** por incendio (nunca focos del mismo incendio en entrenamiento y prueba), por zona (entrenar en España y probar en Portugal) y por año. Modelos pequeños con restricciones físicas (más viento, más rápido).
- **Salvaguardas:**
  - factor acotado, por ejemplo de 0,5 a 2;
  - fuera de las condiciones que vio al entrenar, no corrige y lo dice;
  - cada resultado lleva qué corrección tiene;
  - las pantallas enseñan «física sola» y «física corregida», nunca solo la corregida.
- **Orden:** primero la física; la IA corrige lo que quede. Si la IA corrige mucho algo concreto, es la pista de una física que falta.
- **Datos hoy:** 1.306 focos de fuego libre de las primeras 24 h en 158 incendios, de ellos 837 de camino libre en 117 incendios (los que sirven para entrenar; 867 en 118 antes de corregir el redondeo de las etiquetas, 30/10/2026). Es poco para una IA, y por eso va de la mano del apartado 4.2.

#### Primer paso: calibrar pesos internos de la física (26/10/2026)

Antes de corregir la salida, se ajustan unos pocos multiplicadores con sentido físico **dentro** de la cadena del motor (viento a media llama, humedad fina de día y de noche, humedad viva, R0 por tipo de combustible, alargamiento de la elipse, pendiente), cada uno con su rango físico. Conserva la forma, las barreras y el relieve, cada peso se puede contrastar con medidas y, con unos 8 parámetros, 118 incendios bastan. Un peso que se salga de su rango no se adopta: señala una física que falta o una entrada mal. Detalle en `docs/calibracion_pesos.md`.

- **Datos limpios (fase 0, hecha):** 1.306 focos libres de las primeras 24 h en 158 incendios, cada uno etiquetado según si el **camino** hasta él fue libre, solo con lo que vio el satélite: en todas las pasadas intermedias hubo fuego libre cerca del camino y sin huecos de más de 12 h. Quedan 837 focos en 117 incendios para ajustar; 469 quedan como dudosos (867 y 439 antes de corregir el redondeo de las etiquetas, 30/10/2026).
- **Lo que confirma la etiqueta:** los adelantos del segundo día están en los caminos dudosos (33 % antes de tiempo, frente al 13 % en los de camino libre encadenado), y los retrasos en las carreras que siguieron intensas (33 % tarde, 55 % de noche). En los nuevos de Portugal, con solo camino libre, la v26 acierta el 83 % por incendio frente al 67 % con todos.
- **Medida del ajuste:** error logarítmico de la llegada frente al intervalo de las pasadas más la extensión, cada incendio pesa igual; el veredicto sigue siendo la regla del motor en los incendios que no se usaron para ajustar (por zona, por año y por grupos de incendios).
- **En marcha por noches desde el 27/10/2026, no adoptada** (el motor sigue con la física v27 sin pesos). Lo que se preparó:
  - **sistema de versiones:** física (v27) y pesos (p1, p2…) por separado (documento 01 §6.1);
  - **banco rápido:** guarda por incendio todo lo que no depende de los pesos y repite solo la propagación. Reproduce exactamente las llegadas de la pasada medida (comprobado en 3 incendios);
  - **barrido de sensibilidad,** ajuste sin derivadas con prueba en Portugal, en otros años y por grupos de incendios, registro de los pesos y medida con la regla del motor (`tests/ascuas/calibra/ejecuta.sh`).
- **Coste (medido el 27/10/2026 con la v27 y los 158 incendios):** la captura, 16 min y 39 GB; cada evaluación de los 158 incendios, 5,8 min en este equipo (1,8 veces lo estimado el 26/10 con 11 incendios); la calibración completa, unas 35–65 h. Con 64 núcleos, 9–16 h (documento 13 §3).
- **Primera noche (27/10/2026):** barrido hecho y `ajuste_zona` en la evaluación 135 de 250. Entrenando con España y Extremadura (34 incendios), la pérdida baja de 0,272 a 0,217 y la llegada a ±3 h con camino libre sube del 89,8 % al 93,0 %, sobre todo por subir `r0_pasto` a 1,62. Falta la prueba en Portugal (`docs/calibracion_pesos.md` §5.1).
  - El 74 % de la mejora la dan dos incendios, Casas de Millán 2026 y Toledo. Quitando cualquiera de ellos, `r0_pasto` sigue en ~1,6, pero la ganancia es mucho menor.
  - Los adelantos de los incendios largos y de noche no los toca ningún peso: contando foco a foco en los focos de camino libre de esos 34 incendios (un escenario), llegan antes de tiempo el 62 % de los nocturnos y el 77 % de los de más de 12 h.
  - Con lo que se ve, el motor es lento en pasto con viento de día y rápido en las noches de los incendios largos.
  - No gasta cupo de Open-Meteo. Va por tramos de noche: cada incendio evaluado se guarda al momento y la misma orden (`ejecuta.sh noche 09:00`) sigue donde se quedó y se para sola a esa hora. El estado del momento se ve con `ejecuta.sh estado` (`docs/calibracion_pesos.md` §5.1).
- **Base sobre la v27** (datos rehechos el 27/10/2026, los mismos 158 incendios y 1.306 focos): con camino libre, pérdida 0,267 y 90,6 % a ±3 h con un escenario (la v26: 0,332 y 86,0 %). La calibración parte de ahí.

### 4.4 Probabilidad calibrada

Que lo que sale con un 70 % arda el 70 % de las veces, medido en el banco y enseñado con su diagrama de fiabilidad.

### 4.5 Velocidad y resolución

- Precalcular la biblioteca de WindNinja para toda la región: el coste por incendio pasaría a casi cero.
- Una segunda pasada a 10 m en la zona del frente.

### 4.6 Atmósfera acoplada (la ampliación)

- **Qué es:** simular a la vez el fuego y la atmósfera que el propio fuego modifica (columna, aspiración de aire, cambios de viento por las corrientes de salida). Es lo que ningún motor operativo sin atmósfera puede ver.
- **Modelos abiertos:**
  - Meso-NH con ForeFire: Couto y otros (2024) simularon Pedrógão Grande con la atmósfera a 80 m y el fuego a 20 m, y separan un fuego llevado por el viento de uno dominado por la columna;
  - WRF-SFIRE.
- **Qué justifica pedirla:** el banco ya muestra dónde falla la física sin atmósfera. De noche, con la columna mandando, Centinela v25 y FARSITE se quedaban en un tercio (33 %, antes de corregir la humedad del matorral en pyretechnics; con ella, FARSITE 39 % y Centinela v25 22 %). Con la v27, lo que queda por acertar de noche con camino libre son sobre todo esos frentes.
- **Propuesta antes de pedir la potencia:** un piloto en 5–10 incendios del banco con la columna mandando, con las mismas entradas y la misma regla de fuego libre. Candidatos: Navalacruz 2021 (55 frentes libres con la columna mandando), Pinofranqueado 2023, Folgosinho (15/10/2017) y Pedrógão (2017). Del piloto sale el coste real en núcleos y horas por incendio.
- **Coste:** un modelo acoplado es cálculo en paralelo de verdad (centenares de núcleos durante horas). El servidor actual (8 núcleos, 15 GB, sin tarjeta gráfica) no da para eso.

### 4.7 Planes de ataque (más adelante)

Sobre el modelo de fuego libre: dónde y cuándo atacar para frenar la expansión. Es la razón de simular sin bomberos. No se ha empezado.

## Preguntas que suelen hacer

- **«¿Qué necesitáis para mejorar?»** Por orden: datos de llegada de los medios y perímetros horarios de incendios pasados, que dan fuego libre sin sesgo; LiDAR y combustible fino; y potencia de cálculo para el piloto de atmósfera acoplada.
- **«¿Cuál es el mayor riesgo técnico?»** La noche, que según la medida falla hacia un lado u otro, y está medido y acotado:
  - **tarde:** en las versiones anteriores y con todos los focos, el motor llegaba tarde de noche, que es el error peligroso; con la v27 y camino libre, de noche acierta el 85 % por incendio (frente al 91 % del total), y lo que falla son sobre todo los frentes con la columna mandando;
  - **antes de tiempo:** en los incendios largos, contando foco a foco, la v27 va rápida de noche (62 % de los focos nocturnos de camino libre adelantados en los 34 incendios de España y Extremadura de la calibración, un escenario). Para un simulador del peor caso es el error menos grave.
