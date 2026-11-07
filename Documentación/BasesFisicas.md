# Bases físicas de Centinela

**En una frase:** el fuego avanza cuando el calor que manda hacia delante basta para secar y encender el combustible que tiene enfrente; Centinela calcula esa velocidad con la ecuación de Rothermel, le da forma de elipse según el viento y la pendiente, y la extiende por el mapa buscando el camino más rápido.

**Para quién es:** para alguien que sabe la física y las matemáticas de 2.º de bachillerato (energía, potencia, calor específico y latente, vectores, exponenciales, logaritmos y derivadas sencillas) y quiere entender, sin saltos, de dónde sale cada ecuación que usa Centinela para simular un incendio.

**Cómo está escrito:** cada capítulo empieza con la idea física en palabras, luego la ecuación, después qué significa cada término y, casi siempre, un ejemplo con números. Los recuadros «Lo que ya sabes» recuerdan la física de bachillerato que se usa. Los documentos 03 a 07 tienen el detalle de la implementación; este documento es el «por qué».

**Mapa del documento:**

```mermaid
flowchart TD
    E["1-2. Energía y calor:<br/>qué es arder y cómo viaja el calor"] --> C["3. El combustible:<br/>finura, carga, porosidad"]
    C --> H["4. El agua del combustible:<br/>el gran freno"]
    H --> R["5. Rothermel:<br/>la velocidad como cociente de energías"]
    W["6. El viento:<br/>del modelo meteorológico a la llama"] --> R
    P["7. La pendiente"] --> R
    R --> F["8. La forma: la elipse"]
    F --> M["9. Del punto al mapa:<br/>el camino más rápido"]
    M --> S["10. Lo que sale:<br/>intensidad, llama, columna,<br/>copas y pavesas (10.5)"]
    S --> I["11. La incertidumbre:<br/>varios escenarios"]
    I --> L["12. Lo que la física del motor no tiene todavía"]
```

---

## 1. Qué es arder: un problema de energía

### 1.1 El triángulo del fuego

Para que haya fuego hacen falta tres cosas a la vez: **combustible** (la vegetación), **oxígeno** (el aire) y **calor** suficiente para iniciar la reacción. En un incendio forestal el oxígeno sobra, así que lo que decide si el fuego avanza y a qué velocidad es la relación entre el calor y el combustible.

### 1.2 La reacción química

La vegetación está hecha sobre todo de celulosa, hemicelulosa y lignina, moléculas de carbono, hidrógeno y oxígeno. Al arder se combinan con el oxígeno del aire y dan dióxido de carbono, agua y **calor**. De forma simplificada, para la celulosa:

$$(\mathrm{C_6H_{10}O_5})_n + 6n\,\mathrm{O_2} \longrightarrow 6n\,\mathrm{CO_2} + 5n\,\mathrm{H_2O} + \text{calor}$$

Es una reacción **exotérmica**: libera energía. La que libera 1 kg de vegetación seca al arder por completo es el **poder calorífico**, $h$. En Centinela, como en todos los modelos de este tipo:

$$h = 8000\ \text{BTU/lb} \approx 18{,}6\ \text{MJ/kg}$$

> **Lo que ya sabes: energía y potencia.** La energía se mide en julios (J); la potencia es energía por unidad de tiempo, en vatios (1 W = 1 J/s). Un kilo de ramitas secas guarda unos 18,6 MJ, la misma energía que consume una placa de cocina de 2 kW durante unas 2,6 horas.

### 1.3 La madera no arde directamente: la pirólisis

Un detalle importante: la madera sólida no arde. Al calentarse por encima de unos 200–300 °C se **descompone** (pirólisis) y suelta gases inflamables. Son esos gases, mezclados con el aire, los que arden y forman la **llama**. Por eso un combustible tiene que calentarse hasta su **temperatura de ignición**, unos 300–350 °C, antes de prender.

**Consecuencia clave para todo lo que sigue:** el fuego avanza porque la llama calienta el combustible que tiene delante hasta que este también prende. La velocidad del fuego es, en el fondo, **lo rápido que el fuego es capaz de precalentar lo que tiene delante**.

---

## 2. Cómo viaja el calor

El calor de la llama llega al combustible de delante de tres formas.

| Mecanismo | Qué es | Papel en un incendio |
|---|---|---|
| **Radiación** | Energía que viaja como luz, sobre todo infrarroja, sin necesitar materia | La llama «ilumina» el combustible de delante y lo calienta a distancia. Es la que notas en la cara cerca de una hoguera |
| **Convección** | El aire caliente se mueve y lleva el calor consigo | Con viento o en pendiente, la llama y los gases calientes se tumban hacia delante y **tocan** el combustible: es el mecanismo más eficaz |
| **Conducción** | El calor pasa de molécula a molécula dentro de un sólido | Calienta el interior de cada ramita; dentro del lecho es secundaria |

> **Lo que ya sabes: radiación de un cuerpo caliente.** La potencia que radia una superficie crece con la cuarta potencia de su temperatura absoluta (ley de Stefan-Boltzmann, $P = \varepsilon\sigma A T^4$). Una llama a 1.100 K radia unas $(1100/300)^4 \approx 180$ veces más por metro cuadrado que el suelo a temperatura ambiente.

**Por qué importa:** el viento y la pendiente acercan la llama al combustible de delante (más radiación y, sobre todo, contacto directo de los gases calientes). Por eso los dos multiplican la velocidad del fuego, como se verá en los capítulos 6 y 7.

---

## 3. El combustible: no basta con saber cuánto hay

Dos montones con la misma masa arden de forma muy distinta: un kilo de agujas de pino prende con una cerilla y un tronco de un kilo, no. Hay tres propiedades que lo explican.

### 3.1 La finura: superficie por volumen, $\sigma$

Una partícula calienta su interior a través de su superficie. Cuanta más superficie tiene por cada unidad de volumen, antes se calienta entera. Esa relación es $\sigma$ (en ft⁻¹ en el modelo original, es decir, «pies cuadrados de superficie por cada pie cúbico de volumen»).

**Ejemplo con un cilindro** (una ramita) de radio $r$ y largo $\ell$: superficie lateral $2\pi r\ell$, volumen $\pi r^2\ell$, así que

$$\sigma = \frac{2\pi r \ell}{\pi r^2 \ell} = \frac{2}{r}$$

Cuanto más fina, mayor $\sigma$. Una hierba de 0,3 mm de radio tiene un $\sigma$ unas 100 veces mayor que una rama de 3 cm.

Por eso el combustible muerto se clasifica por su grosor:

| Clase | Grosor | $\sigma$ en el modelo (ft⁻¹) | Qué es |
|---|---|---|---|
| 1 h | menos de 6 mm | 1.500–3.500 | hierba seca, hojas, acículas, ramitas |
| 10 h | 6–25 mm | 109 | ramas finas |
| 100 h | 25–75 mm | 30 | ramas gruesas |

El nombre (1 h, 10 h, 100 h) se explica en el capítulo 4: es lo que tardan en secarse o mojarse.

### 3.2 La carga: cuánto combustible hay, $w_o$

Masa de combustible seco por metro cuadrado de suelo (kg/m²). Un pastizal tiene unos 0,2 kg/m²; un matorral denso, 2–5 kg/m².

### 3.3 La porosidad: el empaquetamiento, $\beta$

El combustible ocupa solo una pequeña parte del volumen del lecho: el resto es aire. La fracción ocupada es la **razón de empaquetamiento**:

$$\beta = \frac{\rho_b}{\rho_p},\qquad \rho_b = \frac{w_o}{\delta}$$

- $\rho_b$ es la densidad aparente del lecho (masa de combustible entre volumen del lecho, con $\delta$ su altura).
- $\rho_p$ es la densidad de la propia madera (unos 513 kg/m³; 32 lb/ft³ en el modelo).

**Hay un punto óptimo.** Si el lecho está muy prieto ($\beta$ grande), el aire no entra y el calor no penetra. Si está muy suelto ($\beta$ pequeño), las partículas están tan separadas que una no calienta a la siguiente. Rothermel encontró en el laboratorio que el óptimo depende de la finura:

$$\beta_{op} = 3{,}348\,\sigma^{-0{,}8189}$$

y el modelo usa a menudo el cociente $\beta/\beta_{op}$: 1 es «empaquetado perfecto».

### 3.4 Los modelos de combustible

Medir $\sigma$, $w_o$ y $\delta$ en cada metro del monte es imposible. Por eso se usan **modelos de combustible**: unos pocos tipos estándar con sus valores ya fijados. Centinela usa los 13 de Anderson (1982) (pastos 1–3, matorrales 4–7, hojarasca bajo arbolado 8–10, restos de corta 11–13) y algunos propios (21 pasto disperso; 91 urbano, 92 agua, 93 roca, 94 regadío, que no arden o casi no arden). El documento 02 explica cómo se asigna a cada celda de 30 m.

---

## 4. El agua del combustible: el gran freno

### 4.1 La humedad del combustible

Se mide respecto a la masa **seca**:

$$M = \frac{m_{agua}}{m_{seca}}$$

Una hoja con 80 g de agua por cada 100 g de materia seca tiene $M = 0{,}8$, es decir, el 80 %. (Por eso la humedad del combustible vivo puede pasar del 100 %.)

### 4.2 Por qué el agua frena tanto: calor específico y calor latente

Antes de prender, el combustible tiene que calentarse hasta la ignición, y **su agua también**: primero hay que calentarla hasta 100 °C y después evaporarla entera.

> **Lo que ya sabes: calor específico y latente.** Calentar una masa $m$ un salto $\Delta T$ cuesta $Q = m\,c\,\Delta T$. Evaporarla cuesta $Q = m\,L$. Para el agua, $c = 4{,}18$ kJ/(kg·K) y $L = 2257$ kJ/kg.

**El calor de ignición de Rothermel.** Por cada kilo de combustible seco con humedad $M$:

$$Q_{ig} = 250 + 1116\,M\quad[\text{BTU/lb}]\qquad\Longleftrightarrow\qquad Q_{ig} \approx 581 + 2596\,M\quad[\text{kJ/kg}]$$

Con lo que ya sabes se entiende cada número:
- **581 kJ/kg** es calentar la madera seca desde la temperatura ambiente hasta la ignición.
- **2596 kJ/kg** por cada kilo de agua es casi exactamente calentarla de unos 20 °C a 100 °C y evaporarla: $4{,}18\times 80 + 2257 = 2591$ kJ/kg.

**Ejemplo:** con $M$ = 5 %, $Q_{ig} = 581 + 130 = 711$ kJ/kg. Con $M$ = 20 %, $Q_{ig} = 581 + 519 = 1100$ kJ/kg. Cuatro veces más agua exige un 55 % más de energía para encender cada kilo.

### 4.3 Hacia dónde tiende la humedad: la humedad de equilibrio

Una ramita muerta intercambia agua con el aire: si el aire está seco, pierde agua; si está húmedo, la gana. Con el tiempo llega a una **humedad de equilibrio** (EMC) que depende de la humedad relativa $H$ y la temperatura $T$ del aire. Centinela usa las ecuaciones empíricas de Simard (1968), las del sistema de peligro de EE. UU. (con $T$ en °F y $H$ en %):

$$
\mathrm{EMC}=\begin{cases}
0{,}03229 + 0{,}281073\,H - 0{,}000578\,H\,T & H<10\\
2{,}22749 + 0{,}160107\,H - 0{,}01478\,T & 10\le H<50\\
21{,}0606 + 0{,}005565\,H^2 - 0{,}00035\,H\,T - 0{,}483199\,H & H\ge 50
\end{cases}
$$

**Ejemplos:**
- **Tarde de verano**, 35 °C (95 °F) y 15 % de humedad relativa: EMC = 2,23 + 2,40 − 1,40 = **3,2 %**.
- **Noche**, 18 °C (64 °F) y 60 %: EMC = 21,06 + 20,03 − 1,35 − 28,99 = **10,8 %**.

Esa diferencia entre el día y la noche es una de las razones por las que los incendios se calman de noche.

### 4.4 Lo que tarda en llegar: el retraso exponencial

Una ramita no salta a la humedad de equilibrio al instante. Cuanto más lejos está, más deprisa cambia. Matemáticamente, la velocidad de cambio es proporcional a la distancia al equilibrio:

$$\frac{dm}{dt} = -\frac{m - \mathrm{EMC}}{\tau}$$

> **Lo que ya sabes: la exponencial.** Es la misma ecuación que la descarga de un condensador o el enfriamiento de un café (ley de Newton del enfriamiento). Su solución es $m(t) = \mathrm{EMC} + (m_0 - \mathrm{EMC})\,e^{-t/\tau}$: la diferencia con el equilibrio se reduce un factor $e \approx 2{,}72$ cada $\tau$ horas.

$\tau$ es el **tiempo de retardo** y da nombre a las clases: 1 h, 10 h y 100 h. Las ramitas finas (mucha superficie por volumen, capítulo 3) se equilibran en una hora; las gruesas tardan días.

En Centinela, hora a hora, eso se escribe así (después de una hora, $e^{-1/\tau}$ es lo que queda de la diferencia):

$$m_{10}(i) = m_{10}(i-1) + \left(1-e^{-1/10}\right)\big(\mathrm{EMC}(i) - m_{10}(i-1)\big)$$

y lo mismo con $\tau = 100$ para la clase de 100 h. Cada hora, la clase de 10 h recorre el $1 - e^{-0{,}1} = 9{,}5\,\%$ de lo que le falta hasta el equilibrio, y la de 100 h, solo el 1 %.

**Dos correcciones del motor:**
- El **fino de 1 h** sigue al aire casi al instante: $m_1 = \mathrm{EMC}$, menos 1 punto entre las 9 y las 19 h, porque al sol el combustible está más caliente que el aire.
- Las series empiezan **72 h antes** del incendio, para que lleguen al inicio con la historia de los días previos.

### 4.5 La humedad de extinción

Por encima de cierta humedad, la llama no da calor suficiente para secar y encender lo de delante: el fuego **se apaga solo**. Es la **humedad de extinción** $M_x$, entre el 12 % (pastos) y el 40 % (algunos matorrales) según el modelo. No es un interruptor brusco: el fuego se va frenando según se acerca (capítulo 5).

### 4.6 El combustible vivo

La hierba verde y las hojas del matorral tienen humedades del 60 al 200 %. Su agua es un enorme sumidero de calor. Centinela fija la del **pasto vivo** por el mes (curado en verano, 30 %) y la del **matorral** con un índice de sequía acumulada, el Drought Code del sistema canadiense:

$$m_{\text{leñosa}} = \mathrm{clip}\big(125 - 0{,}085\cdot \mathrm{DC};\ 60;\ 140\big)\ \%$$

(«clip» quiere decir «recortado entre 60 y 140»). Con la sequía típica de agosto en Extremadura (DC de 600 a 800) sale del 60 al 74 %, que coincide con lo medido en el campo en España (documento 04).

---

## 5. La velocidad del fuego: el modelo de Rothermel

### 5.1 La idea: un balance de energía

Imagina el fuego avanzando a velocidad $R$ (metros por minuto) sobre un lecho de combustible. Fíjate en un trozo del lecho de **un metro cuadrado de sección** (perpendicular al avance) que tiene justo delante.

- **Lo que necesita el combustible para encenderse** (sumidero): cada minuto el frente «se come» un volumen de lecho de $R \times 1$ m³ por metro cuadrado de sección. Eso es una masa $\rho_b\,R$ de combustible, y cada kilo necesita $Q_{ig}$ para encenderse. Pero no hace falta calentar todo el interior de cada partícula, solo una fracción $\varepsilon$ cerca de la superficie. Energía necesaria por minuto: $\rho_b\,\varepsilon\,Q_{ig}\,R$.
- **Lo que llega de la llama** (fuente): la llama libera calor a un ritmo $I_R$ por metro cuadrado de suelo (la **intensidad de reacción**). Solo una fracción $\xi$ llega al combustible de delante (el **flujo de propagación**). El viento y la pendiente aumentan esa fracción en un factor $(1 + \phi_w + \phi_s)$.

En régimen estacionario, lo que llega es igual a lo que se gasta:

$$\rho_b\,\varepsilon\,Q_{ig}\;R = I_R\,\xi\,(1+\phi_w+\phi_s)$$

y despejando:

$$\boxed{R = \frac{I_R\,\xi\,(1+\phi_w+\phi_s)}{\rho_b\,\varepsilon\,Q_{ig}}}$$

Esta es la ecuación de Rothermel (1972). Es el corazón de BehavePlus, FARSITE, FlamMap y de casi todos los sistemas operativos del mundo. **Todo lo que viene en este capítulo es cómo calcular cada término.** Sin viento ni pendiente se llama $R_0$:

$$R_0 = \frac{I_R\,\xi}{\rho_b\,\varepsilon\,Q_{ig}}$$

```mermaid
flowchart LR
    subgraph FUENTE["Fuente: calor que llega delante"]
        IR["I_R: calor liberado<br/>por m² y minuto"]
        XI["ξ: fracción que llega"]
        PW["φw, φs: viento y pendiente"]
    end
    subgraph SUMIDERO["Sumidero: calor que hace falta"]
        RHO["ρb: combustible por m³"]
        EPS["ε: fracción a calentar"]
        QIG["Q_ig: calor por kg<br/>(sube con la humedad)"]
    end
    FUENTE --> R["R = fuente / sumidero"]
    SUMIDERO --> R
```

Las fórmulas que siguen son las de Rothermel (1972) con los ajustes de Albini (1976). Están en el sistema imperial del original (libras, pies, BTU, minutos); el motor convierte al final (anexo de unidades). Los números con decimales «raros» (0,792, 0,681…) son ajustes empíricos que Rothermel obtuvo en el laboratorio quemando lechos de combustible en un túnel de viento.

### 5.2 Mezclar partículas de distinto tamaño

Un lecho real mezcla hierba, ramitas y ramas. Rothermel (con Albini) promedia sus propiedades **pesando cada clase por la superficie que expone al fuego**, porque es la superficie la que recibe el calor:

$$A_j = \frac{\sigma_j\,w_{o,j}}{\rho_p},\qquad f_j = \frac{A_j}{\sum_k A_k},\qquad \sigma = \sum_j f_j\,\sigma_j$$

$A_j$ es la superficie de la clase $j$ por metro cuadrado de suelo y $f_j$, su peso. Como la hierba fina tiene mucha superficie, **domina el comportamiento aunque pese poco**: por eso un pasto seco bajo un pinar decide cómo corre el fuego de superficie.

### 5.3 La intensidad de reacción $I_R$: cuánto calor libera la llama

$$I_R = \Gamma'\,h\,\eta_s\left(w_{n,\text{muerto}}\,\eta_{M,\text{muerto}} + w_{n,\text{vivo}}\,\eta_{M,\text{vivo}}\right)$$

Se lee como «velocidad de reacción × energía por kilo × combustible disponible × frenos»:

- $h$: poder calorífico (capítulo 1).
- $w_n$: la carga neta, sin los minerales que no arden: $w_n = w_o\,(1 - S_T)$, con $S_T = 0{,}0555$.
- $\Gamma'$: la **velocidad de reacción**, la fracción del combustible que se consume por minuto. Es máxima con el empaquetamiento óptimo:

$$\Gamma'_{max} = \frac{\sigma^{1{,}5}}{495+0{,}0594\,\sigma^{1{,}5}},\qquad \Gamma' = \Gamma'_{max}\left(\frac{\beta}{\beta_{op}}\right)^{A} e^{A\,(1-\beta/\beta_{op})},\qquad A = 133\,\sigma^{-0{,}7913}$$

  La forma $x^A e^{A(1-x)}$, con $x = \beta/\beta_{op}$, vale 1 en $x = 1$ y es menor a ambos lados: es la expresión matemática del «punto óptimo» del capítulo 3.3.

- $\eta_M$: el **freno por humedad**. Vale 1 con el combustible seco y 0 al llegar a la humedad de extinción:

$$\eta_M = 1 - 2{,}59\,r_M + 5{,}11\,r_M^2 - 3{,}52\,r_M^3,\qquad r_M = \frac{M}{M_x}$$

- $\eta_s = 0{,}174\,S_e^{-0{,}19} = 0{,}42$: el freno por los minerales (sales que entorpecen la combustión), con $S_e = 0{,}010$.

**Ejemplo, el efecto de la humedad en un pastizal** (modelo 1, $M_x$ = 12 %):

| Humedad del fino | $r_M$ | $\eta_M$ | $Q_{ig}$ (BTU/lb) |
|---|---|---|---|
| 6 % | 0,50 | 1 − 1,295 + 1,278 − 0,440 = **0,54** | 250 + 67 = 317 |
| 10 % | 0,83 | 1 − 2,158 + 3,549 − 2,037 = **0,35** | 250 + 112 = 362 |

La velocidad es proporcional a $\eta_M / Q_{ig}$: pasa a $\frac{0{,}35/362}{0{,}54/317} \approx 0{,}57$. **Subir la humedad del pasto del 6 al 10 % casi divide por dos la velocidad del fuego.** Es exactamente lo que pasa al caer la noche (capítulo 4.3).

**El combustible vivo tiene su propia humedad de extinción** (Albini 1976). Arde mientras el muerto fino que lo rodea tenga calor de sobra para secarlo:

$$W' = \frac{\sum_{\text{muerto}} w_{o}\,e^{-138/\sigma}}{\sum_{\text{vivo}} w_{o}\,e^{-500/\sigma}},\qquad M_{x,\text{vivo}} = \max\!\left(2{,}9\,W'\left(1-\frac{M_{\text{muerto}}}{M_{x}}\right) - 0{,}226;\ M_x\right)$$

Si hay mucho muerto fino y seco ($W'$ grande, $M_{muerto}$ baja), el vivo arde aunque esté húmedo: es lo que pasa en un matorral seco en agosto.

### 5.4 El flujo de propagación $\xi$: qué fracción del calor va hacia delante

$$\xi = \frac{\exp\!\big[(0{,}792+0{,}681\,\sigma^{0{,}5})(\beta+0{,}1)\big]}{192+0{,}2595\,\sigma}$$

Sin viento ni pendiente, solo una parte pequeña del calor de la llama llega al combustible de delante: con los modelos de pasto y matorral sale entre el 3 y el 6 % (por ejemplo, en un pastizal con $\sigma$ = 3.500 y $\beta$ = 0,001, $\xi = e^{4{,}15}/1100 \approx 0{,}058$). El resto sube con los gases calientes. Por eso el viento y la pendiente, que tumban la llama hacia delante, cambian tanto la velocidad.

### 5.5 El sumidero: $\rho_b$, $\varepsilon$ y $Q_{ig}$

- $\rho_b$: combustible por metro cúbico de lecho (capítulo 3.3).
- $\varepsilon = e^{-138/\sigma}$: la **fracción de cada partícula que hay que calentar**. En una hierba muy fina ($\sigma$ = 3.500), $\varepsilon = e^{-0{,}04} = 0{,}96$: se calienta entera. En una rama de 100 h ($\sigma$ = 30), $\varepsilon = e^{-4{,}6} = 0{,}01$: solo su piel; por eso las ramas gruesas apenas frenan el avance aunque pesen mucho.
- $Q_{ig}$: el calor de ignición con su agua (capítulo 4.2).

Se suman las clases con los mismos pesos $f_j$ del apartado 5.2.

### 5.6 Comprobación: ¿lo hace bien el motor?

Con las condiciones estándar de la guía de Anderson (1982) (fino muerto al 8 %, vivo al 100 %, viento a media llama de 8 km/h, en llano), las velocidades de Centinela coinciden con las publicadas: razón entre 0,81 y 1,30 en los 13 modelos, casi todas entre 0,9 y 1,1 (tabla en el documento 06). En el pastizal (modelo 1) salen unos 27 m/min, 1,6 km/h.

### 5.7 Donde Rothermel se queda corto: el matorral

Rothermel se ajustó con lechos de laboratorio bajos y homogéneos. En el matorral real (alto, poroso, con mucha carga viva) se queda muy corto: comparado con 132 fuegos experimentales de matorral (68 de España y Portugal), da de mediana el 29 % de la velocidad medida. Por eso Centinela corrige la velocidad de la cabeza en los modelos de matorral con una **ley empírica** ajustada a esos fuegos (Anderson y otros 2015):

$$\ln R = 1{,}0654 + 0{,}801\,\ln U_{10} - 0{,}0535\,M + 0{,}4555\,\ln H$$

($R$ en m/min, $U_{10}$ viento a 10 m en km/h, $M$ humedad del fino en %, $H$ altura del matorral en m).

> **Lo que ya sabes: logaritmos y leyes de potencias.** Tomar exponenciales a los dos lados da $R = e^{1{,}0654}\,U_{10}^{0{,}801}\,H^{0{,}4555}\,e^{-0{,}0535 M}$: la velocidad crece casi proporcional al viento, como la raíz de la altura del matorral, y cae un 5 % por cada punto de humedad.

**Ejemplo:** viento de 20 km/h, fino al 6 %, matorral de 1,83 m: $\ln R = 1{,}065 + 2{,}400 - 0{,}321 + 0{,}275 = 3{,}419$, así que $R = 30$ m/min, 1,8 km/h.

El motor no sustituye a Rothermel: multiplica $R_0$ del matorral por el cociente entre la velocidad empírica y la de Rothermel en las mismas condiciones (acotado entre 0,5 y 4). Así la cabeza sale como la medida en los experimentos, y se conserva todo lo demás: la forma, la pendiente, las barreras.

---

## 6. El viento

El viento es, con la humedad, lo que más cambia la velocidad del fuego. Llegar del viento de un modelo meteorológico al viento que «siente» la llama tiene cuatro pasos.

```mermaid
flowchart LR
    A["Modelo meteorológico<br/>viento a 10 m, celdas de 1–25 km"] --> B["Relieve (WindNinja):<br/>crestas, valles, giros"]
    B --> C["De 10 m a la altura de la llama<br/>(perfil logarítmico)"]
    C --> D["Rachas:<br/>viento efectivo"]
    D --> E["φw en Rothermel"]
```

### 6.1 El relieve: la conservación de la masa (WindNinja)

> **Lo que ya sabes: la ecuación de continuidad.** En una tubería, el caudal se conserva: $A_1 v_1 = A_2 v_2$. Si la tubería se estrecha, el agua va más deprisa.

El aire se comporta igual a escala de valles y montañas. Al subir una cresta, la capa de aire que pasa por encima se «estrecha» contra la capa de arriba y se acelera; en el fondo de un valle protegido, se frena. **WindNinja** (Servicio Forestal de EE. UU.) busca el campo de viento más parecido al del modelo meteorológico que cumpla la conservación de la masa en cada punto del relieve. En tres dimensiones, conservar la masa de un fluido incompresible es

$$\nabla\cdot\vec u = \frac{\partial u}{\partial x}+\frac{\partial v}{\partial y}+\frac{\partial w}{\partial z} = 0$$

(«todo lo que entra en un cubito de aire, sale»). Encontrar ese campo exige resolver una **ecuación de Poisson**, $\nabla^2\lambda = f$, la misma que aparece en electrostática ($\nabla^2 V = -\rho/\varepsilon_0$).

Como esa ecuación es casi lineal en la velocidad de entrada, Centinela la resuelve **una vez por dirección** (8 direcciones) con un viento de referencia y guarda, para cada celda de 30 m, cuánto se acelera o frena el viento (un factor) y cuánto gira. Cada hora, el motor toma la dirección del viento del modelo, interpola entre las dos direcciones vecinas y aplica ese factor y ese giro.

### 6.2 De 10 m a la altura de la llama: el perfil logarítmico

El viento sopla más flojo cerca del suelo, frenado por el rozamiento con la vegetación. Cerca de una superficie rugosa, la velocidad crece con el **logaritmo** de la altura:

$$u(z) = \frac{u_*}{\kappa}\,\ln\!\left(\frac{z-d}{z_0}\right)$$

con $u_*$ una velocidad característica del rozamiento, $\kappa = 0{,}41$ (constante de von Kármán), $d$ la altura a la que «empieza» el viento sobre la vegetación y $z_0$ la rugosidad.

Rothermel necesita el viento **a media altura de la llama**. Promediando ese perfil sobre la altura de la llama (Albini y Baughman 1979) sale el **factor de ajuste del viento**, que pasa del viento a 20 pies (6,1 m) al de la llama:

$$\mathrm{WAF} = \frac{1{,}83}{\ln\!\left(\dfrac{20+0{,}36\,\delta}{0{,}13\,\delta}\right)}$$

con $\delta$ la altura del lecho en pies. Los números tienen sentido físico: $0{,}64\,\delta$ es el desplazamiento $d$ ($20 + \delta - 0{,}64\,\delta = 20 + 0{,}36\,\delta$) y $0{,}13\,\delta$ es la rugosidad $z_0$. Sale **0,36** en un pastizal corto y **0,55** en un matorral alto: la llama del pasto siente un tercio del viento de 6 m.

Bajo los árboles el dosel frena el viento mucho más, y se usan valores fijos: 0,20 en hojarasca bajo bosque, 0,25 en pinar con sotobosque, 0,35 en dehesa.

Antes, del viento a 10 m al de 20 pies: $u_{20} = u_{10}/1{,}15$.

### 6.3 Cuánto empuja el viento: una ley de potencias

Rothermel midió que el viento multiplica la velocidad del fuego como una potencia del viento:

$$\phi_w = C\,U^{B}\left(\frac{\beta}{\beta_{op}}\right)^{-E}$$

con $U$ el viento a media llama (ft/min) y los coeficientes, que dependen de la finura:

$$C = 7{,}47\,e^{-0{,}133\,\sigma^{0{,}55}},\qquad B = 0{,}02526\,\sigma^{0{,}54},\qquad E = 0{,}715\,e^{-3{,}59\times10^{-4}\sigma}$$

El exponente $B$ está entre 1,3 y 2,1: **doblar el viento multiplica su efecto entre 2,5 y 4 veces**. Los combustibles finos, con $B$ mayor, son los más sensibles al viento.

### 6.4 Las rachas: por qué el viento medio no basta (viento efectivo)

> **Apagado por defecto desde la v28 (31/10/2026).** La cuenta que sigue es una cota por arriba: el fuego no sigue las rachas de segundos, solo cambios de un minuto o más. En la estrategia regresiva se quitó. Sin él, lo quemado en 24 h baja un 7 % y la llegada a los focos queda igual. El escenario de rachas sigue entre los 6.

El viento no es constante dentro de una hora: sube y baja. Como el efecto del viento crece más deprisa que el propio viento (exponente $B > 1$), **las rachas empujan más de lo que el viento medio compensa en las calmas**. Matemáticamente, la media de $U^B$ es mayor que la media de $U$ elevada a $B$.

**Ejemplo con dos momentos:** media hora a 2 m/s y media hora a 6 m/s, con $B = 2$. El viento medio es 4 m/s y $4^2 = 16$. Pero la media de los efectos es $(2^2 + 6^2)/2 = 20$: un 25 % más.

Centinela lo calcula suponiendo que el viento dentro de la hora sigue una distribución **lognormal** con un coeficiente de variación $c$ (desviación típica entre media), que se estima con la racha máxima del modelo meteorológico:

$$c = \mathrm{clip}\!\left(\frac{G/\bar U - 1}{3};\ 0;\ 0{,}6\right)$$

Para una lognormal, la media de $U^B$ tiene una forma exacta. Si $\ln U$ es normal con media $\mu$ y varianza $s^2$, entonces $\overline{U^k} = e^{k\mu + k^2 s^2/2}$, el viento medio es $\bar U = e^{\mu + s^2/2}$ y $1 + c^2 = e^{s^2}$. Dividiendo:

$$J_V = \frac{\overline{U^B}}{\bar U^{\,B}} = e^{B(B-1)s^2/2} = \left(1+c^2\right)^{B(B-1)/2}$$

y el motor multiplica $\phi_w$ por $J_V$. Con $c$ = 0,3 y $B$ = 1,5 es un +3 %; con viento muy racheado ($c$ = 0,6) y $B$ = 2, un +36 %.

---

## 7. La pendiente

En una ladera, el fuego que sube tiene la llama más cerca del combustible de arriba: lo calienta por radiación y, sobre todo, los gases calientes lo lamen al subir pegados al terreno. Rothermel:

$$\phi_s = 5{,}275\,\beta^{-0{,}3}\,\tan^2\varphi$$

con $\varphi$ el ángulo de la pendiente. Al ir con el **cuadrado** de la tangente, el efecto crece muy deprisa: una ladera de 20° ($\tan^2 = 0{,}13$) empuja casi 3 veces más que una de 12° ($\tan^2 = 0{,}05$).

### 7.1 Viento y pendiente: suma de vectores

Viento y pendiente no siempre empujan hacia el mismo lado: el viento puede venir de lado de la ladera. Como en FARSITE, Centinela los suma **como vectores**:

$$\vec\phi = \phi_w\,\hat w + \phi_s\,\hat s,\qquad \phi_e = |\vec\phi|,\qquad R_{max} = R_0\,(1+\phi_e)$$

con $\hat w$ la dirección hacia la que sopla el viento y $\hat s$ la de subida de la ladera. La cabeza del fuego va hacia donde apunta $\vec\phi$.

> **Lo que ya sabes: suma de vectores.** Si el viento empuja con $\phi_w = 3$ hacia el norte y la pendiente con $\phi_s = 1$ hacia el este, el empuje total es $\sqrt{3^2+1^2} = 3{,}16$, apuntando 18° al este del norte ($\arctan(1/3)$).

---

## 8. La forma del incendio: la elipse

### 8.1 Por qué una elipse

Rothermel da la velocidad de la **cabeza** (el frente que va a favor del viento). Los **flancos** van más despacio y la **cola**, que avanza contra el viento, muy despacio. Las observaciones de fuegos que crecen desde un punto con viento constante muestran que la forma resultante se parece mucho a una **elipse** con el punto de inicio cerca de su extremo trasero. Con más viento, más alargada.

### 8.2 Lo alargada que es: la relación largo/ancho

Anderson (1983) ajustó la relación entre el largo y el ancho de la elipse con el **viento efectivo** $U$ (el viento que daría en llano el mismo empuje $\phi_e$), en m/s, como lo usa FARSITE (Finney 1998):

$$\frac{L}{B} = 0{,}936\,e^{0{,}2566\,U} + 0{,}461\,e^{-0{,}1548\,U} - 0{,}397$$

Sin viento vale 1 (un círculo); con 1,56 m/s, 1,36; con 5 m/s, unos 3,2. Centinela la acota entre 1 y 8.

> **Una lección de unidades (v26).** Hasta la versión 25, el motor metía aquí el viento en millas por hora, un número 2,24 veces mayor que en m/s. Los fuegos salían demasiado estrechos: con 5,6 km/h de viento, $L/B$ = 2,2 en lugar de 1,36. Corregirlo mejoró sobre todo la extensión del fuego libre: +7,8 puntos de coincidencia con lo que ardió en los 158 incendios con fuego libre en sus primeras 24 h (6 escenarios). La llegada a ±3 h mejoró +5,0 en los 65 incendios con los que se eligió la versión, y +2,5 [−0,5, +5,5] en los 158, un intervalo que toca el 0 (documentos 07 y 09 §7.1). En física, las unidades no son un detalle.

> **La elipse ×2 (v28, 31/10/2026).** Desde la v28, la elipse es el doble de alargada que la de Anderson, con la misma velocidad de cabeza: $L/B = 1 + 2\,(L/B_{\mathrm{Anderson}} - 1)$.
> - **Ejemplo con 1,56 m/s:** sale 1,72 en lugar de 1,36. La cola va al 10 % de la cabeza en lugar del 19 %, y cada flanco se abre al 32 % en lugar del 44 % (con las fórmulas de §8.3).
> - **Por qué:** los incendios reales a 24 h son más alargados que la elipse de Anderson.
>   - Alexander (1985) ajustó la relación con incendios reales y da elipses más alargadas cuando el viento es fuerte.
>   - En tres incendios del banco, lo real sigue siendo más alargado incluso con la elipse ×2: en Llerena, 3,02 en EFFIS, frente a 1,72 con la elipse de antes y 1,95 con la ×2.
> - **Con una elipse más redonda y la misma cabeza, el fuego quema más hacia los lados.** Eso era buena parte de lo que sobraba (documento 09 §6.8).

### 8.3 La velocidad en cada dirección: la ecuación polar de la elipse

> **Lo que ya sabes: la elipse.** Es el conjunto de puntos cuya suma de distancias a dos focos es constante. Su **excentricidad** $e$ mide lo aplastada que es: 0 es un círculo y cerca de 1, una elipse muy alargada. Medida desde un foco, la distancia al borde en la dirección $\theta$ es $r(\theta) = \dfrac{p}{1-e\cos\theta}$ (ecuación polar con el polo en un foco).

Con el inicio del fuego en el foco trasero, la velocidad en la dirección $\psi$ (con $\theta$ la dirección de la cabeza) es justo esa ecuación polar, escalada para que en la cabeza valga $R_{max}$:

$$e = \frac{\sqrt{(L/B)^2-1}}{L/B},\qquad R(\psi) = R_{max}\,\frac{1-e}{1-e\cos(\psi-\theta)}$$

- **Cabeza** ($\psi = \theta$): $R = R_{max}$.
- **Cola** ($\psi = \theta + 180°$): $R = R_{max}\,\dfrac{1-e}{1+e}$.
- **Anchura:** el ancho máximo de la elipse crece a $R_{max}\sqrt{\dfrac{1-e}{1+e}}$ por cada lado.

**Ejemplo con 1,56 m/s de viento efectivo:** $L/B$ = 1,36, $e = \sqrt{1{,}36^2-1}/1{,}36 = 0{,}678$. La cola avanza a $(1-0{,}678)/(1+0{,}678)$ = **19 %** de la cabeza, y cada flanco se abre a $\sqrt{0{,}19}$ = **44 %**. Por eso, con poco viento, los incendios crecen casi tanto a lo ancho como a lo largo.

### 8.4 El principio de Huygens

Lo que hace el motor equivale a una idea de la óptica: el **principio de Huygens**. Cada punto del frente actúa como una fuente de una pequeña elipse (con la forma que dictan su combustible, su pendiente y su viento), y el nuevo frente es la envolvente de todas esas elipses. Así, con combustible, relieve y viento distintos en cada celda, el incendio deja de ser una elipse y adopta su forma real.

---

## 9. Del punto al mapa: el camino más rápido

### 9.1 El principio de Fermat del fuego

> **Lo que ya sabes: el principio de Fermat.** La luz va de un punto a otro por el camino que tarda **menos tiempo**, no por el más corto. Por eso se refracta al pasar del aire al agua: le compensa recorrer más trayecto en el aire, donde va más deprisa.

El fuego hace lo mismo: llega a cada punto del terreno por el camino más rápido desde el inicio. Si delante hay un río y a un lado un puente de matorral, el fuego rodea. Centinela calcula, para cada celda de 30 m, el **tiempo mínimo de llegada**: el primer minuto en que el fuego la alcanza por cualquier camino (como el MTT de FlamMap, Finney 2002).

### 9.2 El algoritmo de Dijkstra

Es el mismo método que usa un navegador GPS para encontrar la ruta más rápida:
1. Se empieza con las celdas que arden en el minuto 0.
2. Se toma la celda **con el menor tiempo** de todas las pendientes y se da por definitiva: ningún otro camino puede llegar antes a ella, porque todos los demás pasan por celdas que arden más tarde.
3. Desde ella se calcula cuándo llegaría el fuego a cada vecina. Si ese tiempo mejora el que tenían, se apunta.
4. Se repite hasta pasar el horizonte de la simulación.

Cada celda puede saltar a **16 vecinas**: las 8 de alrededor y 8 «saltos de caballo» (2 celdas en una dirección y 1 en la otra). Con solo 8, las direcciones posibles irían cada 45° y un fuego circular saldría octogonal; con 16 van cada 18–27° y la forma se distorsiona mucho menos.

### 9.3 El tiempo de un salto: la media armónica

Un salto diagonal o de caballo cruza varias celdas que pueden tener combustible distinto. El tiempo de recorrer un tramo es distancia entre velocidad, así que con tramos iguales:

$$t_{vecino} = t + d\cdot\frac{1}{n}\sum_{k=1}^{n}\frac{1}{R_k(\psi)}$$

con $d$ la longitud del salto, $\psi$ su dirección y $R_k$ la velocidad en cada muestra (con su combustible, pendiente, viento y barrera).

> **Lo que ya sabes: la velocidad media.** Si vas la mitad del camino a 10 km/h y la otra mitad a 1 km/h, tu velocidad media no es 5,5 km/h sino $\frac{2}{1/10+1/1} = 1{,}8$ km/h: es la **media armónica**. El tramo lento manda.

Por eso una franja de combustible lento frena el salto entero, y si en alguna muestra la velocidad es cero (agua, roca), el salto queda bloqueado: el fuego no «salta» un río en diagonal.

### 9.4 Las barreras

Carreteras y ríos se representan como celdas que dejan pasar un porcentaje de la velocidad (del 5 % en autovías al 90 % en caminos de servicio; 10 % en ríos). No son muros: con viento o pendiente a favor se cruzan, despacio, como en la realidad.

---

## 10. Lo que sale además de la velocidad

### 10.1 La intensidad del frente (Byram)

La **intensidad lineal** es la potencia que libera cada metro de frente:

$$I = H\,w\,R\qquad [\text{kW/m}]$$

con $H$ el calor por kilo (kJ/kg), $w$ el combustible que se consume en la llama (kg/m²) y $R$ la velocidad (m/s). Tiene sentido dimensional: (kJ/kg)·(kg/m²)·(m/s) = kJ/(s·m) = kW/m.

**Ejemplo:** pastizal ($w$ ≈ 0,17 kg/m²), $H$ = 18.600 kJ/kg y $R$ = 27 m/min = 0,45 m/s: $I$ ≈ 1.400 kW/m. Cada metro de frente es como 700 placas de cocina encendidas.

Es la medida que dice si un frente se puede atacar (siguiente apartado).

### 10.2 La longitud de llama

Byram relacionó la longitud de la llama con la intensidad:

$$L = 0{,}0775\,I^{0{,}46}\qquad[\text{m, con } I \text{ en kW/m}]$$

Con 1.400 kW/m salen unos 2,2 m. Es lo que se ve desde fuera y lo que usan los bomberos para decidir. Las referencias habituales, que son también las del módulo de extinción del motor (documento 07), despejando $I$ de la fórmula:

| Llama | Intensidad | Quién puede pararla |
|---|---|---|
| hasta 1,2 m | hasta unos 390 kW/m | herramientas de mano |
| hasta 2,4 m | hasta unos 1.750 kW/m | autobombas y maquinaria |
| hasta 3,4 m | hasta unos 3.700 kW/m | con medios aéreos, de día |
| más de 3,4 m | más | ningún medio: es **fuego libre** |

### 10.3 ¿Manda el viento o manda la columna? El número convectivo de Byram

Un incendio mete energía en el aire y forma una **columna** de aire caliente que sube (como el humo de una vela, pero de kilómetros). Si el viento es fuerte, la columna se tumba y el viento manda. Si el viento es flojo y el fuego potente, la columna sube recta, aspira aire de alrededor y **el propio fuego crea su viento**. El número convectivo de Byram compara las dos cosas:

$$N_c = \frac{2\,g\,I}{\rho\,c_p\,T_a\,U^3}$$

- En el numerador, la potencia del fuego que se convierte en flotación (el aire caliente es menos denso y sube: es el principio de Arquímedes).
- En el denominador, la energía cinética que trae el viento: el flujo de energía cinética del viento crece con $U^3$.

Con $N_c < 2$ manda el viento; con $N_c > 10$ manda la columna.

**Ejemplo:** el pastizal de antes (1.400 kW/m), con aire a 300 K ($\rho$ = 1,2 kg/m³, $c_p$ = 1.005 J/(kg·K)):
- con viento de 5 m/s: $N_c = \dfrac{2\cdot 9{,}81\cdot 1{,}4\times10^6}{1{,}2\cdot 1005\cdot 300\cdot 125} = 0{,}6$, manda el viento;
- con 2 m/s, típico de una noche en calma: $N_c = 9{,}4$, casi manda la columna.

Ese régimen, con la columna mandando, es el que un motor sin atmósfera no puede representar, porque usa solo el viento de la atmósfera (capítulo 12). En el banco, de noche, el 60 % de los frentes libres lo tienen (v25, 70 incendios), y con la v27 lo que queda por acertar de noche son sobre todo esos frentes. Ojo: «manda la columna» no es lo mismo que «viento en calma». Con la v26, de noche y con camino libre, el motor acertaba menos con viento de 3 m/s o más (41 % de los focos) que en calma (48 %): lo que fallaba eran las carreras largas e intensas (documento 10 §2).

### 10.4 El paso a copas (en prueba)

Si la intensidad del fuego de superficie supera la que hace falta para secar y encender las copas, el fuego sube a los árboles (Van Wagner 1977):

$$I_0 = \big(0{,}010\,\mathrm{CBH}\,(460+25{,}9\,\mathrm{FMC})\big)^{1{,}5}$$

con CBH la altura de la base de las copas (m) y FMC la humedad de las hojas (%). Con copas a 4 m y hojas al 100 %, $I_0$ ≈ 1.350 kW/m. Los números 460 y 25,9 tienen el mismo sentido que en el capítulo 4.2: calor para calentar la hoja seca y para evaporar su agua. En el motor sirve hoy para el indicador de copas de la ficha.

### 10.5 Las pavesas (en el motor desde la v27)

Un frente muy intenso lanza trozos encendidos que, llevados por el viento, prenden nuevos focos por delante. Centinela tiene un modelo (distancia media $10\,I^{0{,}3}U^{0{,}55}$ m, como ELMFIRE, con la probabilidad de ignición de Schroeder 1969). Cada celda que arde con más de 1.000 kW/m lanza, de media, K pavesas por cada MW/m de intensidad; desde la v27, K = 0,1. Es la pieza que más ha mejorado las carreras largas: con camino libre y a más de 5 km, el motor llega a tiempo al 74 % de los frentes frente al 46 % sin pavesas (documento 09 §7.2).

---

## 11. La incertidumbre: por qué varios escenarios

Ningún modelo meteorológico acierta el viento exacto de cada hora. Por eso Centinela no hace una simulación sino **seis**: con los vientos de cinco modelos meteorológicos distintos (AROME, ICON, IFS, AIFS, GFS) y uno con las rachas. El resultado es la **mediana** de los tiempos de llegada: el valor que deja la mitad de los escenarios por delante y la mitad por detrás. Se usa la mediana y no la media porque un escenario disparatado no la arrastra.

La dispersión entre escenarios es, además, información: si los seis dicen lo mismo, la previsión es fiable; si se separan, hay que tener cuidado (documento 03).

---

## 12. Lo que la física del motor no tiene todavía

Conviene saber dónde acaba el modelo:

1. **El régimen estacionario.** Rothermel supone que el fuego avanza a velocidad constante para unas condiciones dadas. Un fuego real acelera al empezar y tarda en adaptarse cuando cambia el viento.
2. **El viento que crea el propio incendio.** Cuando manda la columna (capítulo 10.3), el fuego aspira aire, crea corrientes descendentes y puede correr 3 veces más (y hasta 34 veces con pirocumulonimbos) de lo que da Rothermel con el viento ambiente (Castellnou y otros 2022). El motor usa solo el viento de la atmósfera. La forma barata de añadir el aire que aspira el fuego (el **potencial pirogénico**: otra ecuación de Poisson, como la del capítulo 6.1, con el frente como sumidero de aire) está implementada y apagada.
   - **Qué hace:** acerca los frentes que se juntan, pero frena las cabezas llevadas por el viento, porque el aire que aspira va contra el viento ambiente.
   - **Primera prueba (13 incendios):** retrasó las llegadas en lugar de acelerar las carreras (documento 05 §6).
   - **Lo que falta para esas carreras** es la aceleración por la columna. Los modelos completos que acoplan atmósfera y fuego tardan horas por incendio (documento 13).
3. **Dos dimensiones.** El motor trabaja sobre el mapa: no simula la columna en altura ni el fuego de copas completo.
4. **Combustible a 30 m.** Una celda tiene un solo tipo de combustible; los mapas de vegetación se equivocan a veces (por ejemplo, ven pasto donde hay piornal).

Cada pieza nueva que intente cubrir estos huecos se prueba con la misma regla: realismo físico primero y, después, que acierte más en el fuego libre de los incendios reales (documento 09).

---

## Anexo A. Unidades y conversiones

El modelo de Rothermel se publicó en unidades imperiales y el motor calcula en ellas por fidelidad al original. Las conversiones que aparecen:

| De | A | Multiplicar por |
|---|---|---|
| ft/min | m/s | 0,00508 |
| m/s | ft/min | 196,85 |
| ft/min | m/min | 0,3048 |
| BTU/lb | kJ/kg | 2,326 |
| lb/ft² | kg/m² | 4,882 |
| t/acre | lb/ft² | 0,0459 |
| ch/h (cadenas por hora) | m/min | 0,335 |
| mi/h | m/s | 0,447 |
| °F | °C | $(F-32)/1{,}8$ |

## Anexo B. Glosario

| Término | Qué es |
|---|---|
| Cabeza, flancos, cola | Partes del frente: la que va a favor del viento, las laterales y la que va en contra |
| Carga ($w_o$) | Masa de combustible seco por m² de suelo |
| Empaquetamiento ($\beta$) | Fracción del volumen del lecho ocupada por combustible |
| Finura ($\sigma$) | Superficie de la partícula por unidad de volumen |
| Humedad de equilibrio (EMC) | Humedad hacia la que tiende una partícula muerta con un aire dado |
| Humedad de extinción ($M_x$) | Humedad a la que el combustible deja de propagar |
| Intensidad de Byram ($I$) | Potencia liberada por metro de frente (kW/m) |
| Intensidad de reacción ($I_R$) | Calor liberado por la llama por m² de suelo y unidad de tiempo |
| Modelo de combustible | Tipo estándar de vegetación con sus propiedades fijadas |
| Número convectivo ($N_c$) | Cociente entre la potencia del fuego y la del viento: dice quién manda |
| Tiempo de retardo ($\tau$) | Tiempo característico en que una clase de combustible se acerca a su humedad de equilibrio |
| Tiempo mínimo de llegada | Primer minuto en que el fuego alcanza una celda por cualquier camino |
| Viento a media llama | El viento a la altura de la llama, el que usa Rothermel |
| Viento efectivo | El viento que daría en llano el mismo empuje que el viento y la pendiente juntos |

## Anexo C. Para seguir leyendo

- Rothermel, R. C. (1972). *A mathematical model for predicting fire spread in wildland fuels.* USDA Forest Service, INT-115. El original, muy legible.
- Andrews, P. L. (2018). *The Rothermel surface fire spread model and associated developments.* USDA Forest Service, RMRS-GTR-371. La mejor explicación moderna de todo el capítulo 5.
- Finney, M. A. (1998). *FARSITE: Fire Area Simulator.* RMRS-RP-4. La elipse y el principio de Huygens aplicados al fuego.
- Documentos 03 a 07 de esta carpeta: cómo está implementado cada paso en el código de Centinela.
