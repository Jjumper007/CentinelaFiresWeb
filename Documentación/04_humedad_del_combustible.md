# 04 · Humedad del combustible

**En una frase:** la humedad del combustible muerto se calcula hora a hora con la temperatura y la humedad del aire de cada escenario (ecuaciones del sistema de peligro de EE. UU.), con un retraso que depende del grosor de la ramita; la del combustible vivo sale del mes o de la sequía acumulada (Drought Code).

La humedad es, junto con el viento, lo que más cambia la velocidad del fuego: un combustible fino al 4 % arde varias veces más deprisa que al 10 %, y al llegar a su **humedad de extinción** deja de propagar (documento 06, amortiguamiento por humedad).

```mermaid
flowchart LR
    T["Temperatura del aire"] --> EMC
    HR["Humedad relativa"] --> EMC
    EMC["Humedad de equilibrio<br/>(Simard 1968)"] --> M1["Fino muerto 1 h<br/>al instante − secado al sol"]
    EMC --> M10["Muerto 10 h<br/>retraso τ = 10 h"]
    EMC --> M100["Muerto 100 h<br/>retraso τ = 100 h"]
    MES["Mes"] --> HV["Herbácea viva"]
    DC["Drought Code (ERA5)<br/>o tabla por mes"] --> LV["Leñosa viva"]
    M1 & M10 & M100 & HV & LV --> ROTH["Rothermel"]
```

## 1. Combustible muerto

### 1.1 Humedad de equilibrio

La humedad de equilibrio (EMC, *equilibrium moisture content*) es la humedad hacia la que tiende una ramita muerta expuesta a un aire con temperatura $T$ (°F) y humedad relativa $H$ (%). Son las ecuaciones de Simard (1968), las del sistema de peligro de EE. UU. (`fire.emc`):

$$
\mathrm{EMC}=\begin{cases}
0{,}03229 + 0{,}281073\,H - 0{,}000578\,H\,T & H<10\\
2{,}22749 + 0{,}160107\,H - 0{,}01478\,T & 10\le H<50\\
21{,}0606 + 0{,}005565\,H^2 - 0{,}00035\,H\,T - 0{,}483199\,H & H\ge 50
\end{cases}
$$

con un mínimo de 1,5 %.

**Dos ejemplos:**
- **Tarde de verano**, 35 °C (95 °F) y 15 %: EMC = 2,23 + 2,40 − 1,40 = **3,2 %**.
- **Noche**, 18 °C (64 °F) y 60 %: EMC = 21,06 + 20,03 − 1,35 − 28,99 = **10,8 %**.

Por eso de noche el fino se humedece hasta el 9–12 % y el fuego simulado se frena tanto (documento 10).

### 1.2 Las tres clases y su retraso

El combustible muerto se clasifica por lo que tarda en ganar o perder humedad: 1 h (hojas, hierba, ramitas de menos de 6 mm), 10 h (6–25 mm) y 100 h (25–75 mm). Cada hora $i$ (`fire.dead_moisture_series`):

$$m_{10}(i) = m_{10}(i-1) + \left(1-e^{-1/10}\right)\,\big(\mathrm{EMC}(i)-m_{10}(i-1)\big)$$

$$m_{100}(i) = m_{100}(i-1) + \left(1-e^{-1/100}\right)\,\big(\mathrm{EMC}(i)-m_{100}(i-1)\big)$$

$$m_1(i) = \max\big(2;\ \mathrm{EMC}(i) - s(i)\big),\qquad m_{10} \leftarrow \max(2{,}5;\ m_{10} - 0{,}5\,s),\qquad m_{100}\leftarrow \max(3;\ m_{100})$$

- **$s(i)$, secado al sol:** vale 1 entre las 9 y las 19 h (hora local) y 0 el resto. Al sol, el combustible está más caliente que el aire y algo más seco.
- **Arranque:** las series de 10 y 100 h arrancan en la media de la EMC de las primeras 24 h y se calculan desde **72 h antes** del inicio, para que lleguen al incendio con la historia de los días previos.
- **El fino de 1 h sigue al aire al instante.** Hay una opción (`humedad_1h`) con un retraso de 1 h, como en Fosberg y Deeming (1971). Salió neutra (+0,04) y está apagada.

### 1.3 Opciones medidas y apagadas

| Opción | Qué hace | Resultado en el banco |
|---|---|---|
| `CENTINELA_SECADO=sol` | El secado sigue a la altura real del sol, $s=\mathrm{sen}(h_\odot)/\mathrm{sen}\,30°$ entre 0 y 1, en lugar de la ventana de 9 a 19 h | Sin efecto (−0,1 puntos): es un punto de humedad como mucho, y de noche vale 0 con los dos métodos |
| `CENTINELA_LLUVIA=1` | La lluvia moja el combustible con la ecuación de lluvia del FFMC (índice de humedad del combustible fino del sistema canadiense FWI; Van Wagner 1987) y se seca después con el retraso de cada clase | En validación |
| `CENTINELA_CINTURON` | Cinturón térmico: de noche, la ladera media es más templada y seca que el fondo del valle | Neutro (−0,06): los focos que llegan tarde de noche están en matorral y arbolado con el fino al 8–12 %, lejos de su humedad de extinción, donde unos grados más apenas cambian la velocidad |
| Hora más cercana (`hora`) | El núcleo usa el dato horario más cercano a la hora real y no la hora en punto anterior | −0,77: es más correcto, pero el retraso compensaba que el motor frena de más por la noche. Apagado hasta corregir esa causa |

## 2. Combustible vivo

Hierba verde y hojas del matorral. Su agua actúa como sumidero de calor (`fire.live_moisture`):

- **Herbácea viva:** 30 % de junio a octubre (curada, casi muerta), 60 % en mayo y noviembre, 120 % el resto del año.
- **Leñosa viva** (matorral, sotobosque):

$$m_{\text{leñosa}} = \mathrm{clip}\big(125 - 0{,}085\cdot \mathrm{DC};\ 60;\ 140\big)\ \%$$

  Sin Drought Code, una tabla por mes: junio 95 %, julio 80 %, agosto y septiembre 70 %, octubre 85 %, el resto 110 %.

**Dónde pesa de verdad (comprobado en el código, 30/10/2026):**
- **La herbácea viva** solo entra en el modelo 2 (pasto bajo arbolado), el único con carga herbácea viva. Los pastos 1 y 3 y el pasto disperso (21) son solo combustible muerto: siguen a la humedad del fino muerto, y nada en ellos representa el rebrote de otoño.
- **En el matorral** (4, 5 y 6), la velocidad de cabeza la fija el modelo empírico (documento 06), que usa el viento, el fino muerto y la altura, pero no la humedad viva. Rothermel solo aporta la forma: el factor empírico/Rothermel, entre 0,5 y 4, compensa casi todo cambio de la leñosa.
  - En Robledo (30/10/2026), subir la leñosa del 85 % al 104 % (un Drought Code de otoño) no frenó el fuego: 14.422 ha a 24 h, frente a 13.197.
- **Por eso, en otoño, la humedad viva casi no frena al motor.** Es una pista del exceso en condiciones suaves, sin medir. Está en `PENDIENTE.md` y en el documento 10 §3.

### 2.1 El Drought Code

Es el índice de sequía profunda del sistema canadiense FWI (*Fire Weather Index*, índice meteorológico de peligro de incendio; Van Wagner 1987), calculado cada día a mediodía con la serie de ERA5 (el reanálisis meteorológico del centro europeo ECMWF) desde el 1 de marzo (`motor/fwi.py`). Sin lluvia:

$$\mathrm{DC}_t = \mathrm{DC}_{t-1} + 0{,}5\,\big(0{,}36\,(T+2{,}8) + L_f\big)$$

con $L_f$ el ajuste de la duración del día por mes. Con lluvia de más de 2,8 mm, $r_d = 0{,}83R - 1{,}27$, $Q_0 = 800\,e^{-\mathrm{DC}_{t-1}/400}$, $Q_r = Q_0 + 3{,}937\,r_d$ y $\mathrm{DC}_r = 400\ln(800/Q_r)$.

Un DC de 600–800, típico de agosto en Extremadura, da una leñosa del 57–74 %, que con el tope inferior queda en 60–74 %.

### 2.2 ¿Es realista? Comprobación con medidas de campo

El 25/10/2026 se comparó con **Globe-LFMC 2.0** (LFMC: *live fuel moisture content*, humedad del combustible vivo; Yebra y otros 2024): 18.338 medidas de humedad viva tomadas en el campo en 183 sitios de España (1996–2021), cortando ramas, pesándolas y secándolas al horno. En el matorral:

| Mes | Mediana medida | El 10 % más seco | Centinela (sin DC) |
|---|---|---|---|
| Julio | 77 % | 52 % | 80 % |
| Agosto | 72 % | 50 % | 70 % |
| Septiembre | 72 % | 51 % | 70 % |

Por especies, en verano: coscoja 74 %, romero 64–75 %, jaras 69–74 %, brezos 61–70 %.

**Conclusión:** la suposición es realista para un día típico. Los incendios ocurren los días más secos, cuando la humedad viva real ronda el 50–60 %, y el tope inferior del 60 % podría bajarse al 50 % con estos datos. Esa bajada ya entra en la calibración de pesos como el peso `viva_lenosa`, que suma o resta puntos a la humedad leñosa (rango de −15 a +5). La primera noche de la calibración p1 sobre la v27 (27/10/2026) dio +0,77 puntos, casi sin cambio, en la mejor evaluación provisional del ajuste con 42 incendios de entrenamiento; la calibración sigue y no está adoptada (`docs/calibracion_pesos.md` §5.1).

## 3. Sentinel-2 y la humedad viva

Con Sentinel-2, el motor clasifica cada celda de matorral, arbolado o dehesa en cinco clases de NDMI (índice de humedad de la vegetación, documento 02 §6) respecto a la mediana de la zona (de −1,5 a +1,5 desviaciones robustas), con multiplicadores de la humedad leñosa de 0,75 a 1,25. **Está fuera del cálculo**: no mejoró los incendios de 2026 en que se probó y solo se enseña como información.

## Preguntas que suelen hacer

- **«¿Por qué no medís la humedad del combustible en el campo?»** Ningún sistema operativo puede medirla en tiempo real celda a celda. Se estima con la meteorología, como hacen BehavePlus, FARSITE y los sistemas de peligro de EE. UU. y Canadá. La satelital (Sentinel-2, NDMI) se calcula pero aún no ha demostrado mejorar el resultado.
- **«¿Qué pasa de noche?»** El aire se enfría y se humedece, el fino pasa del 3–5 % al 9–12 % y la velocidad de Rothermel cae mucho. Es la principal fuente de error conocida del motor (documento 10).
