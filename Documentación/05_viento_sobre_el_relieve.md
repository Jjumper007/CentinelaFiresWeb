# 05 · Viento sobre el relieve

**En una frase:** el viento de los modelos meteorológicos (celdas de 1,5 a 25 km) no ve valles ni crestas; WindNinja lo recalcula sobre el relieve a 150 m para cada una de 8 direcciones, y después se reduce a la altura de la llama y se corrige por las rachas.

```mermaid
flowchart LR
    U10["Viento del modelo<br/>a 10 m (zona)"] --> WN["WindNinja<br/>factor y giro por celda<br/>(8 direcciones, interpoladas)"]
    WN --> U20["Viento a 20 pies<br/>u20 = u10 / 1,15"]
    U20 --> WAF["Reducción a media llama<br/>WAF (abierto o bajo arbolado)"]
    WAF --> PHI["Efecto del viento<br/>φw = C·U^B·(β/βop)^−E"]
    RACH["Variabilidad dentro de la hora<br/>(rachas)"] --> JV["Viento efectivo<br/>(1+c²)^(B(B−1)/2)"]
    JV --> PHI
    PHI --> ROS["Velocidad de Rothermel"]
```

## 1. WindNinja

- **Qué es:** un modelo de viento del Servicio Forestal de EE. UU. (Forthofer y otros) que resuelve la **conservación de la masa** del aire sobre el relieve. El viento se acelera en las crestas y en las laderas a barlovento, se frena en los valles y a sotavento, y gira siguiendo el terreno. Es el estándar que usan FARSITE y FlamMap.

- **Cómo lo usa Centinela, la «biblioteca de vientos»** (`motor/windninja.py`):
  1. El solver de conservación de masa es casi lineal en la velocidad de entrada. Por eso basta con resolverlo **una vez por dirección** con un viento uniforme de referencia: 10 m/s a 10 m, en las 8 direcciones (N, NE, E…), con malla de 150 m y rugosidad de matorral (`brush`).
  2. Para cada celda de 30 m se guarda cuánto se acelera o frena el viento respecto a la entrada (**factor**, acotado entre 0,05 y 4) y cuánto gira (**giro**, en radianes).
  3. En cada hora, el núcleo toma la dirección de la que sopla el viento del modelo, **interpola** entre los dos sectores vecinos y aplica ese factor y ese giro (`fire._sector`; el giro se interpola por su seno y su coseno). La interpolación es la corrección `sectores` de la v23, +0,09; antes se tomaba el sector más cercano.
  4. La biblioteca se calcula una vez por ventana y se guarda en `var/windninja`. Un incendio nuevo en la misma ventana ya no la recalcula.

- **Coste:** unos 20 s en una ventana pequeña y hasta 3,5 min en la mayor del banco (Navaconcejo, 8 núcleos). Es casi todo el tiempo de una simulación (medido con la v25, documento 09 §8; la v27 no se ha cronometrado en el banco). Como solo depende del relieve y no del tiempo meteorológico, **se puede precalcular para toda la región** y el coste en un incendio sería casi cero.

- **Integración actual:** WindNinja 4.0.0 para Windows, llamado desde WSL. Un servidor Linux necesitaría la versión de Linux (se compila desde su código fuente). Si WindNinja falla o no está, el motor sigue con MicroMet (apartado 2) y lo anota.

## 2. MicroMet (respaldo)

Si no hay WindNinja, el viento se ajusta con la fórmula empírica de MicroMet (Liston y Elder 2006) (`fire.viento_relieve`, `fire._relieve`):

$$W_{celda} = W\,\big(1 + 0{,}5\,\Omega_s + 0{,}5\,\Omega_c\big),\qquad \theta_{celda} = \theta - 0{,}5\,\Omega_s\,\mathrm{sen}\big(2(\xi-\theta)\big)$$

- $\Omega_s$ es la pendiente en la dirección del viento (positiva a barlovento), escalada a ±0,5.
- $\Omega_c$ es la curvatura (positiva en crestas), calculada con una escala de 2 km y también escalada a ±0,5.
- $\xi$ es la orientación de la ladera.

Fue la pieza de la v21 (+0,34 en el banco). WindNinja la sustituyó en la v22 por ser más física. Las dos no se suman: ajustan el viento al mismo relieve.

## 3. Del viento a 10 m al viento a media llama

Rothermel necesita el viento **a la altura de media llama**, no el de 10 m.

1. **De 10 m a 20 pies (6,1 m)**, la referencia de Rothermel: $u_{20} = u_{10}/1{,}15$, y en las unidades del modelo, ft/min: $u_{20}\,[\text{ft/min}] = u_{10}\,[\text{m/s}]/1{,}15 \times 196{,}85$.

2. **De 20 pies a media llama**, con el factor de ajuste del viento $\mathrm{WAF}$ (`fire.waf`):
   - **En abierto**, según la altura del lecho de combustible $\delta$ (pies) (Albini y Baughman 1979; Andrews 2012):

$$\mathrm{WAF} = \frac{1{,}83}{\ln\!\left(\dfrac{20+0{,}36\,\delta}{0{,}13\,\delta}\right)}$$

     Da unos 0,36 para el pasto corto (modelo 1) y unos 0,55 para el matorral alto (modelo 4).
   - **Bajo arbolado**, valores fijos de viento abrigado: 0,20 en hojarasca y bosque con restos (8, 9, 10), 0,25 en pinar con sotobosque (7) y 0,35 en dehesa (2).

$$U_{\text{llama}} = \mathrm{WAF}\cdot u_{20}$$

**Comparación con otros modelos:** pyretechnics, en modo superficie (sin dosel), no reduce el viento bajo los árboles y usa la fórmula de abierto también en arbolado. En el banco se probó quitar el abrigo a Centinela (`CENTINELA_WAF=abierto`): sube un poco la noche (26 % → 30 %) y el arbolado (38 % → 40 %), pero no cierra la diferencia. Se mantiene el abrigo porque es lo físicamente correcto bajo un dosel.

## 4. Viento efectivo (v24; apagado por defecto desde la v28)

> **Desde la v28 (31/10/2026)** sale de la coherencia por defecto: es una cota por arriba, y sin él lo quemado en 24 h baja un 7 % con la misma llegada (158 incendios, documento 09 §6.8). `CENTINELA_COHERENCIA=defecto,viento_efectivo` lo vuelve a poner.

- **El problema:** el efecto del viento en Rothermel crece como $U^B$, con $B$ entre 1,3 y 2,1 según el combustible. Un viento que cambia dentro de la hora empuja de media más que su media: la media de $U^B$ es mayor que $(\bar U)^B$.

- **La variabilidad dentro de la hora** sale de la racha máxima. Con un factor de pico de unas 3 desviaciones típicas para una racha de 3 s en una hora (`sim.variabilidad`):

$$c = \mathrm{clip}\!\left(\frac{G/\bar U - 1}{3};\ 0;\ 0{,}6\right)$$

  El tope del 60 % se debe a que el fuego no sigue ráfagas de segundos, solo cambios de un minuto o más.

- **Para un viento lognormal de variabilidad $c$**, el empuje medio es exactamente el del viento medio multiplicado por (`sim.factor_viento_efectivo`):

$$J_V = \left(1+c^2\right)^{B(B-1)/2}$$

- **En el núcleo:** $\phi_w \leftarrow J_V\,\phi_w$ por combustible y hora.
- **Medido:** +0,38 sobre la v23. No sustituye al escenario de rachas: sin él, −0,95, y sin los dos, −1,23.

## 5. Cómo se combinan en una celda

En el núcleo (`fire._cabeza`), para la celda $(r,c)$ y la hora $h$:

1. Se toma el viento del escenario: el de su serie o el de la rejilla de 4 km y su dirección.
2. $\phi_w$ (documento 06) se multiplica por el viento efectivo $J_V$.
3. Se aplica el relieve. Con WindNinja, $\phi_w \leftarrow \phi_w\cdot f_a^{\,B}$ y la dirección gira lo que diga la biblioteca. Con MicroMet, igual con su factor $w_m$.
4. El efecto del viento y el de la pendiente se suman **como vectores** (apartado 3 del documento 06).

## 6. Viento que crea el propio incendio (apagado y descartado en esta forma; 26/10/2026)

- **Física:** el frente activo es un sumidero de aire: el penacho sube y por abajo entra aire de los lados. Se modela con el **potencial pirogénico** de Hilton y otros (2018), con el viento inducido como gradiente de un potencial: $\nabla^2\psi = \nu$, $\vec u_p = \nabla\psi$.
- **Fuerza del sumidero:** sale de la teoría de penachos (Morton, Taylor y Turner 1956), sin ajustar nada al banco. Con flotabilidad $F = gI/(\rho c_p T_a)$, el penacho sube a $w = F^{1/3}$ y el aire entra por cada lado a $u_e = \alpha w$, con $\alpha$ = 0,1 (0,08–0,16 en la literatura). Con 10.000 kW/m, $u_e$ ≈ 0,7 m/s.
- **Implementación** (`motor/piro.py`, `fire._cabeza`):
  - el frente de cada hora es la banda de celdas a las que llega el fuego esa hora;
  - Poisson se resuelve en una malla de 150 m (transformada de senos) y su gradiente se suma **como vector** al viento a media llama, después del WAF y de WindNinja;
  - el motor itera 2 veces (propaga, calcula el campo con ese frente y vuelve a propagar), mezclando cada campo con el anterior.
  - Interruptor: `CENTINELA_PIRO=1` (con `_ALFA`, `_MALLA`, `_ITER` y `_RELAJA`). Apagado, el motor da exactamente lo mismo (prueba de identidad en 3 incendios con 6 escenarios).
- **Pruebas sintéticas** (`tests/ascuas/convenciones.py` §15, todas bien): la fuerza coincide con la teoría; sin viento, un fuego desde un punto sigue siendo un círculo; dos fuegos cercanos se atraen (el espacio entre ellos arde un 10 % antes); con viento de 8 m/s la cabeza llega igual y el fuego se estrecha (de 63 a 56 filas).
- **Lo que hace y lo que no:** no empuja hacia delante un frente aislado, porque el aire que le llega desde lo no quemado y desde lo quemado se compensa más o menos. Acelera los frentes que se juntan o se cierran y frena los convexos, como la cabeza de un incendio llevado por el viento, donde el aire que aspira va contra el viento ambiente.
- **Primera prueba en incendios reales** (26/10/2026, un escenario, 13 incendios: los 9 con más retrasos en caminos libres, Navalacruz incluido, y 4 típicos):
  - las llegadas se **retrasan**, con una mediana de +0,1 a +1,8 h según el incendio;
  - en las carreras que ya llegaban tarde, el retraso crece: Navalacruz pasa del 76 % al 81 % de focos tarde o sin llegar y Tábara del 43 % al 50 %;
  - la extensión baja en Navalacruz, de 0,51 a 0,45; en Tábara, de 0,91 a 0,82; en Llerena, de 0,64 a 0,05;
  - los incendios típicos no cambian.
- **Conclusión:** con el viento inducido a la altura de la llama y α = 0,1, la pieza frena el fuego en vez de acelerar las carreras, y no arregla lo que tenía que arreglar (las carreras nocturnas que el motor no alcanza). Queda apagada y descartada en esta forma; no se ha pasado por el banco entero.
  - La puerta del núcleo (un campo de viento extra por hora, `PP`) se queda: sirve para los siguientes niveles, el régimen de columna y el viento 3D con penacho (documento 13).
  - Lo que falta para esas carreras no es la aspiración del frente, sino la aceleración de la cabeza cuando manda la columna (Castellnou y otros 2022).

## Preguntas que suelen hacer

- **«¿Por qué no un modelo de viento más complejo (CFD, dinámica de fluidos computacional; LES, simulación de grandes remolinos)?»** Por el tiempo. WindNinja de conservación de masa resuelve una ventana de 50 km en segundos por dirección, y la biblioteca de 8 direcciones se reutiliza. Un modelo de dinámica de fluidos completo (WindNinja tiene un modo así, y existen WRF y Meso-NH) tardaría horas: sirve para estudios, no para una alerta.
- **«¿WindNinja mejoró el banco?»** Salió neutro (−0,06) frente a MicroMet, y se adoptó por ser más físico. En la prueba pieza a pieza del 25/10/2026, quitarlo no cambia el acierto en fuego libre (+0,4, sin diferencia significativa). Su efecto local es real, pero en el conjunto del banco no es lo que decide.
- **«¿Y el viento que genera el propio incendio?»** Está implementada la versión barata, el aire que aspira el frente (apartado 6), pero está apagada y descartada en esta forma: en la prueba con 13 incendios frena el fuego en lugar de acelerar las carreras que el motor no alcanza. La aceleración de la cabeza por la columna, y del todo el acoplamiento fuego-atmósfera, siguen sin modelar. Son la razón de la ampliación que se quiere pedir (documentos 10 y 13).
