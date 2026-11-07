# 06 · Velocidad del fuego: el modelo de Rothermel

**En una frase:** la velocidad a la que avanza el fuego en cada celda es el cociente entre el calor que la llama manda hacia delante y el calor que necesita el combustible de delante para encenderse (Rothermel 1972); el viento y la pendiente multiplican el primero, y en el matorral se corrige con un modelo empírico ajustado a 132 fuegos experimentales.

## 1. La idea física

```mermaid
flowchart LR
    subgraph FUENTE["Fuente de calor (numerador)"]
        IR["Intensidad de reacción I_R<br/>calor liberado por m² y minuto"]
        XI["Fracción que llega delante ξ<br/>(flujo de propagación)"]
        PW["Viento φw y pendiente φs<br/>inclinan la llama hacia delante"]
    end
    subgraph SUMIDERO["Sumidero de calor (denominador)"]
        RHO["Densidad del lecho ρb"]
        EPS["Fracción que hay que calentar ε"]
        QIG["Calor de ignición Q_ig<br/>(sube con la humedad)"]
    end
    FUENTE --> R["R = I_R·ξ·(1+φw+φs) / (ρb·ε·Q_ig)"]
    SUMIDERO --> R
```

$$\boxed{R = \frac{I_R\,\xi\,(1+\phi_w+\phi_s)}{\rho_b\,\varepsilon\,Q_{ig}}}$$

Es un balance de energía en régimen estacionario. El frente avanza tan deprisa como sea capaz de precalentar hasta la ignición el combustible que tiene delante. Es el modelo de superficie de BehavePlus, FARSITE, FlamMap, Prometheus y la mayoría de sistemas operativos del mundo, con la ponderación de Albini (1976) para lechos de varias clases de partícula.

Está en `fire.rothermel`. Calcula en el sistema imperial del modelo original (libras, pies, BTU, minutos) y devuelve metros y minutos.

## 2. Datos de partida

Por modelo de combustible (documento 02) y para cada clase de partícula $j$ (muerto 1 h, 10 h y 100 h; herbáceo y leñoso vivos):

| Símbolo | Qué es | Unidad | Valor en el código |
|---|---|---|---|
| $w_{o,j}$ | Carga seca | lb/ft² | t/acre × 0,0459137 |
| $\sigma_j$ | Superficie por volumen de la partícula | ft⁻¹ | 1 h según el modelo; 10 h: 109; 100 h: 30; vivas: 1.500 |
| $\delta$ | Altura del lecho | ft | según el modelo |
| $M_{x}$ | Humedad de extinción del muerto | fracción | según el modelo (12–40 %) |
| $M_j$ | Humedad de la partícula | fracción | documento 04 |
| $\rho_p$ | Densidad de la partícula | lb/ft³ | 32 |
| $h$ | Poder calorífico | BTU/lb | 8.000 |
| $S_T$ | Contenido mineral total | — | 0,0555 |
| $S_e$ | Contenido mineral efectivo | — | 0,010 |

## 3. Las ecuaciones, una a una

### 3.1 Ponderación de las partículas (Albini 1976)

Cada clase pesa según la superficie que expone al fuego:

$$A_{j} = \frac{\sigma_j\,w_{o,j}}{\rho_p},\qquad f_{ij} = \frac{A_{ij}}{A_i},\qquad f_i=\frac{A_i}{A_T}\qquad (i = \text{muerto}, \text{vivo})$$

$$\sigma_i = \sum_j f_{ij}\,\sigma_{ij},\qquad \sigma = \sum_i f_i\,\sigma_i,\qquad w_{n,i}=\sum_j f_{ij}\,w_{o,ij}\,(1-S_T)$$

### 3.2 Empaquetamiento del lecho

$$\rho_b = \frac{\sum w_o}{\delta},\qquad \beta = \frac{\rho_b}{\rho_p},\qquad \beta_{op} = 3{,}348\,\sigma^{-0{,}8189}$$

$\beta/\beta_{op}$ dice si el lecho está más prieto o más suelto de lo óptimo para arder.

### 3.3 Velocidad de reacción

$$\Gamma'_{max} = \frac{\sigma^{1{,}5}}{495+0{,}0594\,\sigma^{1{,}5}},\qquad A = 133\,\sigma^{-0{,}7913},\qquad \Gamma' = \Gamma'_{max}\left(\frac{\beta}{\beta_{op}}\right)^{A} e^{A\,(1-\beta/\beta_{op})}$$

### 3.4 Amortiguamiento por humedad y por minerales

$$\eta_{M} = 1 - 2{,}59\,r_M + 5{,}11\,r_M^2 - 3{,}52\,r_M^3,\qquad r_M = \frac{M_f}{M_x}\ (\eta_M = 0 \text{ si } r_M\ge 1)$$

$$\eta_s = 0{,}174\,S_e^{-0{,}19}\ (= 0{,}42)$$

**Humedad de extinción del combustible vivo** (Albini 1976). El vivo arde mientras el muerto fino que lo rodea tenga calor de sobra para secarlo:

$$W' = \frac{\sum_{\text{muerto}} w_{o}\,e^{-138/\sigma}}{\sum_{\text{vivo}} w_{o}\,e^{-500/\sigma}},\qquad M_{x,vivo} = \max\!\left(2{,}9\,W'\left(1-\frac{M_{f,muerto}}{M_{x}}\right) - 0{,}226;\ M_x\right)$$

### 3.5 Intensidad de reacción

$$I_R = \Gamma'\,h\,\eta_s\left(w_{n,muerto}\,\eta_{M,muerto} + w_{n,vivo}\,\eta_{M,vivo}\right)\quad [\text{BTU}/(\text{ft}^2\,\text{min})]$$

### 3.6 Flujo de propagación y sumidero de calor

$$\xi = \frac{\exp\!\big[(0{,}792+0{,}681\,\sigma^{0{,}5})(\beta+0{,}1)\big]}{192+0{,}2595\,\sigma}$$

$$\varepsilon_j = e^{-138/\sigma_j},\qquad Q_{ig,j} = 250 + 1116\,M_j\ \ [\text{BTU/lb}],\qquad \rho_b\varepsilon Q_{ig} = \rho_b\sum_i f_i \sum_j f_{ij}\,\varepsilon_{ij}\,Q_{ig,ij}$$

### 3.7 Velocidad sin viento ni pendiente

$$R_0 = \frac{I_R\,\xi}{\rho_b\,\varepsilon\,Q_{ig}}\quad[\text{ft/min}] \;\times 0{,}3048 \to \text{m/min}$$

### 3.8 Viento y pendiente

$$\phi_w = C\,U^{B}\left(\frac{\beta}{\beta_{op}}\right)^{-E},\quad C = 7{,}47\,e^{-0{,}133\,\sigma^{0{,}55}},\quad B = 0{,}02526\,\sigma^{0{,}54},\quad E = 0{,}715\,e^{-3{,}59\times10^{-4}\sigma}$$

con $U$ el viento a media llama en ft/min (documento 05).

$$\phi_s = 5{,}275\,\beta^{-0{,}3}\,\tan^2\varphi$$

**Suma vectorial.** Como en FARSITE, el viento y la pendiente no siempre empujan en la misma dirección. Centinela los suma como vectores (`fire._cabeza`):

$$\vec\phi = \phi_w\,\hat w + \phi_s\,\hat s,\qquad \phi_e = |\vec\phi|,\qquad R_{max} = R_0\,(1+\phi_e)$$

La dirección de máxima propagación es la de $\vec\phi$. A $\phi_w$ se le aplican antes el viento efectivo $J_V$ y el factor del relieve $f_a^{\,B}$ (documento 05). Desde la v28, el viento efectivo está apagado por defecto ($J_V = 1$).

**Sin «límite de viento».** Rothermel propuso un tope a la velocidad con viento muy fuerte. Andrews, Cruz y Rothermel (2013) mostraron que ese tope no se sostiene con los datos, y el motor no lo aplica.

### 3.9 Intensidad y longitud de llama

$$H_A = I_R\,\frac{384}{\sigma}\ \ (\text{calor por unidad de área}),\qquad I_B = \frac{H_A\,R}{60}\ \ [\text{kW/m}],\qquad L = 0{,}0775\,I_B^{0{,}46}\ \ [\text{m}]$$

Son la intensidad de Byram (1959) y su longitud de llama. Se usan en la ficha (longitud de llama a la llegada), en el indicador de copas y en la extinción (que está apagada).

## 4. Cómo se calcula en la práctica: tablas por combustible y hora

Calcular Rothermel celda a celda sería lento. Como $R_0$ y los coeficientes solo dependen del modelo de combustible y de la humedad, y la humedad es igual en toda la ventana en cada hora, el motor calcula **una tabla por escenario** (`fire.build_tables`): para cada uno de los 14 modelos y cada hora, $R_0$, $\phi_w$ con el viento del punto, $H_A$ y los coeficientes $C$, $B$, $(\beta/\beta_{op})^E$ y el de pendiente. El núcleo solo consulta la tabla y aplica la pendiente y el viento de cada celda.

## 5. Comprobación con la tabla publicada (Anderson 1982)

Con las condiciones estándar de la guía de Anderson (1982), muerto al 8 %, vivo al 100 %, viento a media llama de 8 km/h (5 mi/h) y en llano, la fórmula de Centinela da (25/10/2026):

| Modelo | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Centinela (ch/h) | 81,1 | 32,5 | 102,1 | 71,4 | 14,5 | 29,6 | 25,9 | 1,8 | 7,6 | 7,9 | 5,6 | 11,9 | 14,1 |
| Publicado (ch/h) | 78 | 35 | 104 | 75 | 18 | 32 | 20 | 1,6 | 7,5 | 7,9 | 6,0 | 13 | 13,5 |
| Razón | 1,04 | 0,93 | 0,98 | 0,95 | 0,81 | 0,92 | 1,30 | 1,10 | 1,01 | 1,00 | 0,93 | 0,92 | 1,05 |

1 ch/h (cadena por hora) = 0,335 m/min. La implementación reproduce el modelo publicado. Las pequeñas diferencias vienen del redondeo de la tabla original.

## 6. Corrección empírica en el matorral (v25)

- **El problema:**
  - Rothermel con los modelos de matorral (4, 5 y 6) se comparó con **132 fuegos experimentales de matorral** (Anderson y otros 2015, datos de FireBench, licencia Apache 2.0; 68 en España y Portugal). Rothermel se queda muy corto: factor mediano 0,29 y solo el 21 % dentro de ×2.
  - Es un resultado conocido: el modelo se calibró con lechos de laboratorio homogéneos, y el matorral real es alto, poroso y con mucha carga viva.

- **El modelo empírico**, con la forma de Anderson y otros (2015), ajustado con esos fuegos (`tests/ascuas/matorral/ajuste.py`):

$$\ln R = 1{,}0654 + 0{,}801\,\ln U_{10} - 0{,}0535\,M + 0{,}4555\,\ln H$$

  con $R$ en m/min, $U_{10}$ el viento a 10 m en km/h, $M$ la humedad del fino muerto en % y $H$ la altura del matorral en m (1,83 en el modelo 4; 0,61 en el 5; 0,76 en el 6).

- **Validación:**
  - Dejando fuera un país cada vez: 68 % dentro de ×2.
  - En **31 incendios reales de matorral no usados** para ajustar: **81 % dentro de ×2, frente al 44 % de Rothermel**.

- **Cómo se aplica sin romper la física** (`fire.factores_matorral`):
  - No sustituye a Rothermel. Para cada hora y modelo de matorral se calcula el factor
    $$F = \mathrm{clip}\!\left(\frac{R_{empírica}}{R_{Rothermel,\ cabeza\ en\ llano}};\ 0{,}5;\ 4\right)$$
    y se multiplica $R_0$ por él.
  - Así la cabeza en llano sale como la empírica, y el motor conserva todo lo demás: la forma elíptica, la pendiente, el viento celda a celda y las barreras.
  - Donde Rothermel no propaga (humedad de extinción), el factor es 1 y sigue sin propagar.

- **Medido en el banco:**
  - Frente a la v24, +4,9 puntos de acierto en fuego libre [+2,0, +8,3] en 70 incendios.
  - Noche en frentes libres: del 15 % al 39 % en Extremadura.
  - Quitarlo en la prueba pieza a pieza baja el acierto 3 puntos [−5,5, −1,0].

- **Aparcado:** la misma corrección en el matorral bajo arbolado (modelos 7 y 10, `CENTINELA_MATORRAL_ARB`), con el viento reducido bajo el dosel. Está apagada: los fuegos experimentales son de matorral sin árboles, así que bajo arbolado sería una extrapolación.

## Preguntas que suelen hacer

- **«Rothermel es de 1972, ¿no está superado?»** Es el modelo de superficie de referencia en todo el mundo, con 50 años de validación. Las alternativas operativas (FARSITE, FlamMap, Prometheus, ELMFIRE) lo usan también. Su debilidad conocida es el matorral y los lechos no homogéneos, y por eso Centinela lo corrige con datos experimentales donde se queda corto. Los modelos físicos completos de dinámica de fluidos (WFDS, FIRETEC) existen, pero tardan horas o días por incendio.
- **«¿Habéis inventado alguna ecuación?»** No en el núcleo físico: son las publicadas, y la comparación con la tabla de Anderson (1982) lo demuestra. Lo propio de Centinela es cómo se combinan (viento efectivo, corrección del matorral, coherencia entre piezas) y la validación sistemática con incendios reales.
- **«¿Qué incertidumbre tiene la velocidad?»** Grande, como en todos los modelos de propagación (la revisión de Cruz y Alexander 2013 lo documenta). En nuestros datos, el mejor modelo de matorral acierta dentro de ×2 en el 68 % de los fuegos experimentales, y Rothermel sin corregir en el 21 %. Por eso el motor da probabilidades y se valida con incendios reales, no con un solo número.
