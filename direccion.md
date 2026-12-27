# Dirección de diseño · Web de Centinela

**En una frase:** la web cuenta un incendio desde los ojos de una dotación en el terreno, con la tableta en la mano. El motor, los satélites y la central aparecen como lo que hay detrás de esa pantalla, no como protagonistas.

Estado: borrador de exploración (07/11/2026; storyboard revisado el mismo día: la web **empieza** junto al bombero, a ciegas). Prototipo en `app/` (`npm run dev`, `?debug` para el panel). Encargo de modelos y animaciones para Blender: `encargo_blender.md`.

---

## 1. La premisa: quién es el protagonista

Centinela lo usan la central y los mandos, pero **sobre todo lo usan los bomberos en el terreno**, en tabletas y móviles, cuando tienen que actuar. Si la web solo enseña el motor (física, isócronas, mapas cenitales), se lee como una herramienta de despacho. Por eso hay que darle la vuelta:

| En vez de… | …la web enseña |
|---|---|
| El incendio visto desde el satélite | El incendio visto **a la altura de los ojos**, desde la pista o la cabina del autobomba |
| El motor calcula | **La tableta te dice** hacia dónde va, cuándo llega y cuánta llama tiene |
| Mapas de probabilidad | «Si te quedas aquí, el fuego llega en 40 min» |
| La central coordina | La central, la dotación y los drones **ven lo mismo** |
| Cifras de validación | Cifras de validación, pero al final: son la razón para fiarse de la pantalla, no el gancho |

**El punto de vista cenital (el mapa) no se pierde: se reinterpreta.** El mapa es lo que se ve *en la pantalla de la tableta*. La transición estrella del prototipo (el bosque se convierte en el mapa) pasa a ser **el bosque que rodea al bombero se convierte en lo que muestra su tableta**.

---

## 2. Lo que tomamos de *The Boat* (SBS)

Analizado en su web el 07/11/2026.

| En *The Boat* | Cómo lo usamos |
|---|---|
| Pantalla negra con lluvia, «Click to start» y «auriculares recomendados» | Pantalla negra con pavesas y «Esto es lo que ve una dotación. Auriculares recomendados». El clic desbloquea el audio |
| Más de 30 efectos de sonido sueltos, cada uno ligado a un momento | El paisaje sonoro es la mitad de la experiencia: chicharras, el primer chasquido, el motor del autobomba, la radio, el viento que rola |
| Lluvia en WebGL siempre encima de la ilustración | Pavesas y ceniza siempre encima: una capa de atmósfera continua |
| Las viñetas se inclinan con la escora del barco | **La cámara se inclina con la pendiente y el viento.** Subir una ladera a pie se tiene que notar |
| Capítulos numerados en una barra lateral, auto-scroll, «20 minutos» | Capítulos con hora en vez de número (`14:02`, `14:19`, `15:40`…) y la duración avisada (~5 min) |
| Monocromo con tinta y grano; fuente manuscrita + serif | Escala de tierra y ceniza; el color se reserva para el fuego y la previsión (§4) |
| Frases cortas sobre la imagen, a golpes | Igual: textos de una o dos líneas, como los mensajes de una ficha |

---

## 3. Principios

1. **La dotación es la protagonista.** Cámara a 1,7 m siempre que se pueda. El plano alto se gana, no se regala.
2. **La tableta es un objeto de la escena.** No es una captura flotante: está en la mano, en el salpicadero, con reflejos, polvo y sol. Lo que se ve en su pantalla es la misma escena 3D renderizada como mapa.
3. **El scroll es el reloj.** Bajar es avanzar en el tiempo del incendio. Subir lo rebobina: solo un modelo puede deshacer un fuego.
4. **Dos colores con significado:** naranja = fuego real, cian = previsión. Todo lo demás, tierra y ceniza. Es la misma regla en la web y en la tableta: la web enseña a leer la app.
5. **Se lee con sol, humo y guantes.** Tipos grandes, contraste alto, cifras en monoespaciada. La web demuestra que la interfaz aguanta esas condiciones.
6. **Informa, no ordena.** Centinela da los datos y el mando decide. Nunca una orden táctica en un texto (regla de los documentos 08 y 11).
7. **Cada cifra con su escenario.** Las cifras de acierto llevan versión, número de incendios y condición. «No hay fuego» y «no lo sabemos» son mensajes distintos (documento 15, §13).
8. **Respeto.** El fuego no es un espectáculo. Hay bomberos que no vuelven. Nada de estética de videojuego, explosiones gratuitas ni «épica».
9. **Sin datos, ceniza; con datos, color.** Es el recurso narrativo central de la apertura. Trabajar a ciegas se ve en gris ceniza (al estilo de *The Boat*). Cuando el bombero enciende la tableta, el color se extiende desde la pantalla al resto del mundo. El paso de un estado a otro cuenta, sin palabras, qué aporta Centinela.

---

## 4. Las tres direcciones, vistas desde el terreno

### A · *A pie de monte* (evolución de «Penillanura», la del prototipo)
- **Qué es:** el mundo low poly del verano ibérico (pasto agostado, encina, jara, pinar en la sierra) visto a la altura del bombero.
- **Paleta:** calima ocre → humo pardo → noche. El naranja del fuego y el cian de la tableta son las únicas luces fuertes.
- **El choque:** de primera persona en la pista, la cámara entra en la pantalla de la tableta, y el mapa de la tableta *es* el valle que tenías delante, con las isócronas encima.
- **A favor:** ya funciona en el prototipo; el low poly aguanta en móviles y permite muchos árboles.
- **En contra:** el low poly puede resultar amable o de juguete si no se cuida la luz y el humo.

### B · *Ceniza y tinta* (al estilo *The Boat*)
- **Qué es:** todo en carbón, tinta y grano. El humo va tapando el paisaje por capas (paralaje 2,5D).
- **El choque:** el humo lo cubre todo, no se ve nada, y **la única cosa nítida y en color es la pantalla de la tableta**. Es la metáfora exacta del producto: cuando no ves el fuego, la tableta sí.
- **A favor:** muy personal y emocional, y la regla de los dos colores se entiende sola.
- **En contra:** necesita ilustración hecha a mano (coste y tiempo) o un shader de tinta muy trabajado.

### C · *Del píxel a la dotación*
- **Qué es:** empieza en órbita, con la península de noche. Un píxel de VIIRS se enciende y **seguimos el aviso hacia abajo**: satélite → motor → ficha → el móvil que vibra en la cabina de un autobomba.
- **El choque:** el zumbido del móvil (con sonido) después de un silencio orbital. La cadena entera dura segundos.
- **A favor:** explica la rapidez de todo el sistema y termina en la persona.
- **En contra:** es más una apertura que una web entera.

### Recomendación (revisada: storyboard del 07/11)
**B abre, A se revela y C pasa a explicar.**
- **B (ceniza):** es el estado inicial, sin datos: el bombero a ciegas entre el humo.
- **A (low poly en color):** es el mundo que aparece al encender la tableta.
- **C (del píxel a la dotación):** ya no es la apertura. Pasa a contar de dónde salen los datos de la pantalla (satélite, motor, central) una vez revelado el mundo.

---

## 5. Guion (revisado el 07/11/2026)

**La idea:** empezar donde empieza el problema. Un bombero en el monte, de noche, entre humo, sin saber dónde está el fuego. Se repite la misma escena, pero esta vez con la tableta.

### Acto I · A ciegas
| | |
|---|---|
| **Imagen** | Junto al bombero, sobre su hombro y a la altura de los ojos. Todo negro y gris ceniza, con grano y ceniza en suspensión, al estilo de *The Boat*. Solo se ve lo que alumbra el frontal del casco: unos metros de humo, matorral y piedras |
| **Acción** | Busca con la mirada y el frontal barre el humo. Se queda quieto porque ha oído algo. **De repente, una llamarada sale del humo por delante, se le echa encima y llena el plano. Fundido a negro** |
| **Texto** (pocas palabras, sobre el negro o al final) | Propuestas: «De noche, entre el humo, el fuego no se ve.» · «Así se trabaja hoy: a ciegas.» · «Un cambio de viento. Diez segundos.» |
| **Sonido** | Respiración dentro del casco, crujidos, el viento que rola, un rugido y silencio en el fundido |
| **Color** | Todo en ceniza. **Propuesta:** la llamarada es lo único en naranja, para que la regla de los dos colores (§3.4) aparezca desde el primer plano |

### Acto II · Con la tableta
| | |
|---|---|
| **Imagen** | **El mismo encuadre y la misma pose del principio del Acto I.** La repetición tiene que reconocerse |
| **Acción** | Empieza igual, pero esta vez se para y saca la tableta de la funda del pecho. Al encenderla, **el color se extiende desde la pantalla a todo el mundo** como una onda: el humo se abre, el gris pasa a verano ibérico y **a lo lejos, en el valle, se ve el incendio** con su frente y la previsión en cian. Levanta la vista de la pantalla al horizonte |
| **Mensaje** | La incertidumbre desaparece: ya sabe dónde está el fuego y hacia dónde va |
| **Texto** | Propuestas: «Ahora sí lo ve.» · «Dónde está. Hacia dónde va. Cuándo llega.» |
| **Cámara** | Sobre el hombro con la tableta en el tercio inferior (el encuadre que ya funciona en el prototipo). Después sube y retrocede hasta la *pose de relevo*: el bombero de espaldas en primer término y el valle delante. Desde ahí la cámara pasa a la web |

### Acto III en adelante · Lo que hay detrás de la pantalla (pendiente de cerrar)
Propuesta para unir la apertura con el resto:
1. **Entrar en la pantalla.** La cámara se acerca a la tableta y el mapa de la pantalla se convierte en el valle, igual que la transición que ya existe en el prototipo, pero al revés.
2. **De dónde sale lo que ve.** Los capítulos que ya estaban pensados, contados como respuesta a la pregunta «¿cómo lo sabe la tableta?»:
   - detectar (satélite y vecinos);
   - predecir (la elipse, seis escenarios, isócronas);
   - el dron que redibuja la previsión;
   - el viento que manda la dotación;
   - sin cobertura;
   - la puesta de sol.
3. **Validación**, con sus cifras y su escenario.
4. **Cierre en espejo:** de vuelta con el bombero, en color y al amanecer, ante el monte quemado pero con el fuego parado. «Ver antes. Llegar antes. Volver todos.»

**Duración objetivo:** los Actos I y II, alrededor de 1 minuto de scroll; la experiencia entera, unos 5 minutos.

---

## 6. De la ficha real a la pantalla

La API ya devuelve una ficha redactada en español para el mando (doc. 15, §3.5). La web debe enseñar **estos campos reales**, no inventarse otros:

> Los «Cap.» de esta tabla son los del guion anterior, de 14 capítulos. Con el guion del 07/11, todos caen en el **Acto III**, que sigue pendiente de cerrar. Se renumerarán cuando esté cerrado.

| Campo de la ficha | Momento de la web | Cómo se ve |
|---|---|---|
| `punto` (coordenadas, paraje, acceso por pista y asfalto) | Cap. 3 | Primera tarjeta de la ficha en el móvil |
| `meteo` (ahora y hora a hora, rachas, discrepancia entre modelos) | Cap. 2, 7 | HUD con temperatura, humedad y flecha de viento que rola |
| `comportamiento` (velocidad y llama de cabeza y flancos, ventana de ataque directo, pavesas) | Cap. 5, 7 | La llama del 3D coloreada por tramos (abajo) |
| `amenazas` (núcleos, tendidos, carreteras) | Cap. 6 | Etiquetas en el terreno: «Pista · 40 min · 83 %» |
| `recursos` (agua para helicópteros, hidrantes, helipuertos) | Cap. 8–9 | Iconos sobrios en el mapa de la tableta |
| `seguridad` (zonas candidatas y rutas) | Cap. 8 | Contorno blanco y ruta discontinua |
| `humo` (hacia dónde va, vías afectadas) | Cap. 7 | El humo del 3D va hacia donde dice la ficha |
| `sol` (puesta: fin de medios aéreos) | Cap. 11 | Cuenta atrás en el HUD |
| `mensaje` (todo en un texto para mensajería) | Cap. 3 o 10 | El texto llega como un mensaje de chat |

**Tramos de llama** (tabla NWCG de capacidad de extinción, Andrews y Rothermel 1982, que usa el motor; doc. 08 §2). Sirven como referencia de color, no como instrucción:

| Llama | Color en la escena |
|---|---|
| < 1,2 m | Ámbar tenue |
| 1,2–2,4 m | Naranja |
| 2,4–3,4 m | Naranja intenso |
| > 3,4 m | Blanco amarillento con bloom |

---

## 7. Ideas de impacto, reenfocadas al terreno

1. **La tableta diegética.** Un objeto 3D en la mano del bombero. Su pantalla es la misma escena renderizada como mapa (render a textura). Al acercarse, entramos en ella.
2. **Sin cobertura.** Las barras de señal bajan a cero con un silencio de audio, y el mapa sigue vivo. Es una de las ventajas más claras para quien está en el monte.
3. **El móvil que vibra.** Después de la calma, el zumbido en el salpicadero. Con sonido, es el «trueno» de nuestra historia.
4. **Rebobinar.** Hacia arriba, el fuego vuelve atrás y los árboles se levantan. Solo un modelo puede hacerlo.
5. **Seis futuros en la pantalla.** Seis frentes translúcidos (5 modelos meteorológicos y uno de rachas) que se superponen hasta dejar ver la probabilidad. Contado desde el terreno: «la pantalla no te da una línea, te da lo que puede pasar».
6. **Las pavesas saltan la pista.** El fuego aparece *por delante*, al otro lado del camino. Es el momento de susto, con corte de sonido.
7. **Inclinación con la pendiente y el viento.** Como el barco de *The Boat*: subir una ladera se siente, y el viento que rola tuerce el horizonte.
8. **El dron redibuja.** La previsión en cian se borra y se vuelve a trazar con lo que ha visto el dron.
9. **Lo que ve la dotación vuelve al sistema.** Una foto con el viento observado sube y la previsión se corrige. El bombero no solo consume datos: los da.
10. **La cuenta atrás del sol.** Al atardecer, el HUD avisa de que los medios aéreos van a dejar de volar.
11. **Datos reales.** El motor exporta `llegada_mediana.tif` e `isocronas.geojson`. El bosque puede arder con una simulación real del banco en vez de la elipse estética del prototipo.
12. **El frontal como única luz** (Acto I). Un cono de luz en el humo: lo único que el bombero puede saber es lo que tiene a tres metros.
13. **La onda de color** (Acto II). La luz de la pantalla tiñe el mundo en un anillo que crece desde la tableta. Es el momento más importante de la web.
14. **La repetición.** Los Actos I y II empiezan igual, fotograma a fotograma. El espectador sabe lo que viene y espera la llamarada… que esta vez no llega.
15. **Modo campo para probar.** Un interruptor que pone la interfaz de la tableta en alto contraste y botones grandes, para enseñar que se puede usar con sol y guantes.

---

## 8. Sistema visual (provisional)

| | Propuesta |
|---|---|
| **Colores de identidad** | Fuego `#ff6a1f` · Previsión `#49d6ff`. No se usan para nada más |
| **Neutros** | Tierra (`#c9a25e`, `#6f6a3a`), ceniza (`#1c1714`), hueso (`#f4ede1`), noche (`#07080a`) |
| **Tipografía** | Titulares en serif con carácter (hoy Instrument Serif; o una manuscrita propia, al estilo de *The Boat*). Interfaz de la tableta en sans de alta legibilidad. **Todas las cifras en monoespaciada** |
| **Textura** | Grano de película, ceniza en suspensión, polvo en la pantalla de la tableta |
| **Movimiento** | Lento y pesado en la calma; nervioso y con sacudidas solo en los momentos de fuego |
| **Sonido** | Ambiente continuo y efectos sueltos por momento. Siempre se puede silenciar |
| **Iconos** | Los de la propia app de campo, para que la web enseñe a leerla |

---

## 9. Lo que hay que evitar

- Parecer una herramienta solo de despacho: pantallas de sala de control, mapas de ciencia ficción, todo visto desde arriba.
- Convertir el fuego en espectáculo o en videojuego.
- Órdenes tácticas en los textos («ataca por el flanco izquierdo»). Siempre información: «llama de flanco 1,1 m».
- Cifras sin escenario o redondeadas para quedar bien.
- Logotipos o nombres oficiales (INFOEX, Junta) sin permiso.
- Pueblos e incendios reales dramatizados sin avisar de que es una recreación.

---

## 10. Pendiente de decidir

1. **Las cifras de acierto.** `00_LEEME` da 92 % (v27) y `11_preguntas_previsibles` da 86 % (v28). El prototipo usa el 86 % con un comentario. Hay que confirmar cuál se publica y con qué escenario.
2. **La interfaz real de la tableta.** Para que la tableta diegética sea creíble, hacen falta capturas de `/v3/tableta.html` y de la app de bomberos.
3. **El público principal de la web.** ¿Bomberos (para que la adopten), financiadores o la Junta (para que la apoyen), o los dos? Cambia el peso de los capítulos 5–9 frente al 12.
4. **¿Un incendio real o uno ficticio?** Uno del banco (Casas de Millán, por ejemplo) da autenticidad. Uno ficticio evita dramatizar un suceso real.
5. **Ilustración.** Si se va por B, ¿hay presupuesto para ilustración a mano o se resuelve con shaders?
6. **Sonido.** ¿Grabaciones propias (radio, autobomba) o bibliotecas?
7. **La llamarada del Acto I:** ¿naranja sobre la ceniza (la regla de los dos colores desde el principio) o también en gris, para que el color llegue de golpe en el Acto II?
8. **El texto del Acto I:** ¿antes de la llamarada, sobre el negro del fundido o en los dos?
9. **El paso al Acto III:** ¿entrar en la pantalla, o subir directamente desde la pose de relevo?

---

## 11. Siguientes pasos en el prototipo

**Hecho (11/11/2026): el aire del Acto I, en volumen.** El humo eran manchas planas, el haz del frontal un cono pintado y la llamarada, carteles. Ahora es un volumen que se calcula por marcha de rayos (`scene/volume/`), con el método del ejemplo `webgpu_volume_fire` de three.js portado a WebGL2: la web no cambia de motor.
- **Humo y haz del frontal.** El humo en suspensión es ruido 3D que deriva. Donde lo cruza la luz del casco se ve el haz, con su forma real y tapado por lo que tenga delante.
- **Llamarada simulada** (`scene/volume/fluid.ts`). Una caja de 12 × 12 × 8 m por delante del bombero donde se simula aire, calor y humo en la tarjeta gráfica (rejilla de 96 × 64 × 96 celdas). No es pasto que arde hacia arriba: una racha de viento trae de frente una cortina de fuego rojo que nace a unos 6 m, avanza y le envuelve. Llega pronto (fotograma 200 de `ciegas`) y el fundido a negro empieza más tarde (2,7), para que se le vea un rato dentro de las llamas. Pegado a la cámara el fuego se desvanece; si no, solo se vería un color liso. La simulación solo avanza: si se sube con el scroll, el fuego se apaga solo en un par de segundos.
- **La racha se nota en todo** (`scene/gust.ts`). El estado del viento es común y lo leen el fuego, las pavesas, la hierba, la ceniza y la luz. Las pavesas (`scene/GustSparks.tsx`) son trazos que el viento arranca del fuego y lleva hasta pasar la cámara; se dibujan después del volumen para que las llamas no las tapen. La hierba se tumba a oleadas hacia donde sopla, la ceniza cruza el plano y la luz de las llamas avanza con la cortina y le da al bombero de frente y desde arriba. La animación de Blender encaja: se sobresalta en el fotograma 158, se cubre la cara en el 168 y el fuego le alcanza hacia el 185.
- **Dónde se dibuja.** Es un pase del postproceso, entre la escena y el bloom, a media resolución y ampliado respetando la profundidad (`scene/volume/VolumePass.ts`).
- **A ciegas no se ven los fuegos lejanos.** Las llamas y pavesas del frente aparecen con la onda de color de la tableta (`uReveal`).
- **Solo en ordenador.** En el nivel bajo siguen los carteles. Si un equipo no llega a unos 28 fotogramas por segundo con el volumen, baja su resolución y, si no basta, vuelve a los carteles.

**Hecho (10/11/2026): alfombra de pasto seco.** El suelo era una superficie lisa con matas sueltas: a la altura de los ojos no hay textura que dé el pego. El objetivo de estilo se matiza: no fotorrealismo total, sino «realista pintado» (la referencia para el suelo es *Ghost of Tsushima*).
- **Briznas en la GPU** (`scene/Grass.tsx`). No hay lista de posiciones: cada brizna se coloca en el shader a partir de su número, sobre una cuadrícula que sigue a la cámara. Tres anillos: cerca, briznas finas y curvas; lejos, menos y más anchas. En ordenador son unas 347.000 briznas; en el nivel bajo, unas 87.000.
- **Solo en la loma del bombero** (`scene/groundCover.ts`). Es el único suelo que la cámara ve de cerca, así que toda la densidad va ahí: hierba cerrada en 38 m alrededor de él, sin calvas, y un borde irregular hasta los 56 m. Fuera, el pasto está pintado en la textura del suelo.
- **Matas, viento y fuego.** Las briznas se agrupan en matas con su altura, tono y caída. Las mueven rachas que cruzan el campo en la dirección del viento. Al llegar el frente prenden, se consumen y dejan un rastrojo negro.
- **Pisan el suelo de verdad.** La altura y la hora de llegada del fuego por vértice están en `lib/ground.ts`; la malla del terreno y la hierba leen los mismos datos. Las briznas toman también la sombra horneada de los árboles.
- **Los planos aéreos, como en Primland.** Primland no dibuja la vegetación baja: la lleva pintada en una sola textura cenital y encima pone árboles 3D y nubes. Aquí igual: Blender siembra el valle de matas de pasto, matorral bajo y piedras (más un camino y un arroyo seco) y lo fotografía desde arriba con luz de cielo. Son dos fotos: todo el valle (640 m) y el centro con más detalle (320 m, 8 cm por píxel). Los árboles, las jaras y las rocas siguen siendo piezas 3D.
- **Scroll al recargar.** El navegador devuelve la página a donde estaba; la escena arranca ya en ese punto en vez de recorrer la historia desde el principio (`scroll.settled` en `store.ts`).
- **Coste.** Unos 0,5 ms por fotograma en una RTX 5070. Sin medir en gráfica integrada ni en tableta real.

**Hecho (10/11/2026): paso al estilo fotorrealista.** El low poly se leía como videojuego; la referencia pasa a ser Primland (terreno sencillo con el color y la luz horneados en Blender). El guion, la cámara y el scroll no cambian. El estado anterior está guardado en la rama `apertura-low-poly`.
- **Una sola fuente.** El relieve (`lib/terrain.ts`) y la posición de cada planta (`lib/forest.ts`) se definen en la web y se exportan a Blender (`npm run world`). Blender hornea con ellos el suelo, así las sombras coinciden con los árboles.
- **Suelo.** Un mapa de color sin luz y otro con las sombras de los árboles y la oclusión del cielo. El sol y el cielo los pone three en tiempo real, y por eso el paso del día a la noche sigue funcionando. De cerca se suma un escaneo de detalle.
- **Vegetación.** Encina, pino, jara, retama, pasto y roca, con hojas renderizadas en Blender y dos niveles de detalle. Se mueven con el viento, se soflaman al llegar el frente y pierden la hoja al quemarse.
- **Fuego y humo.** Secuencias de imágenes renderizadas en Blender: llamas a lo largo del frente, columna de humo que se va con el viento y la llamarada del Acto I. Las isócronas son ahora líneas finas de mapa.
- **Luz.** Alto rango dinámico con curva AgX, bruma con altura (perspectiva aérea), cielo en degradado con el sol velado y antialiasing.
- **Bombero.** Mismo esqueleto y mismas animaciones, con malla redondeada y materiales físicos. De cerca sigue sin ser una persona fotorrealista: es el siguiente salto, y pide un modelo hecho por un artista.
- **Rendimiento.** Dos niveles según el dispositivo (`lib/quality.ts`, se fuerza con `?q=low`). En ordenador, unos 585.000 triángulos y 144 fps; en el nivel bajo, unos 310.000. Falta medirlo en una tableta real.

Pendiente de esta línea: texturas KTX2 (hace falta instalar KTX-Software; hoy van en WebP), el mismo tratamiento para la interfaz de la tableta y sonido.

**Hecho (08/11/2026): la apertura en la web (Actos I y II).** El guion del scroll está en `lib/timeline.ts`, medido en pantallas: 14 capítulos de 100vh exactos.
- `apertura.glb` se recorre fotograma a fotograma con el scroll, y su cámara lleva el plano hasta la pose de relevo (s = 6,4), donde sigue la cámara de la web.
- Ceniza, onda de color desde la pantalla y fundido a negro están en un solo postproceso (`scene/Effects.tsx`).
- Humo, ceniza en el aire y haz del frontal solo los ve la cámara principal, no el mapa de la tableta.
- El terreno no se aplana: es el set de Blender el que se adapta a la ladera real, salvo los 3–6 m que pisa el bombero (`scene/ApertureSet.tsx`). Sus bordes acaban con el color del terreno.

Decisiones provisionales: llamarada naranja sobre la ceniza (§10, punto 7), texto antes de la llamarada y sobre el negro (punto 8), y subida directa desde la pose de relevo (punto 9). El capítulo «calma» se ha retirado.

**Hecho antes (07/11/2026): el final al hombro.** Tras el plano cenital, la cámara cae sobre una loma del flanco norte (`lib/shot.ts`) donde hay un bombero de espaldas, con el frente a unos 25 m. Después se coloca sobre su hombro derecho, con la tableta en el tercio inferior y el valle ardiendo arriba. La pantalla muestra el mapa en vivo: la escena renderizada desde arriba, con rumbo arriba y una marca de «estás aquí» que solo ve esa cámara. La interfaz de la tableta queda pendiente del rework.

1. Bajar la cámara a la altura de los ojos en los capítulos 2–8 y reservar el plano alto para el 1, el 9 y el 12.
2. ~~Añadir la tableta como objeto 3D con la escena renderizada en su pantalla.~~ Hecho con `useFBO`. Falta la interfaz encima del mapa.
3. Puerta de audio y los primeros cuatro sonidos: chicharras, vibración, chasquido, viento.
4. Tramos de llama por colores (§6) en el material del fuego.
5. Inclinación de la cámara ligada a la pendiente y al viento.
6. Probar la lectura de un `isocronas.geojson` real para sustituir la elipse estética.

---

## 12. Qué se hace en Blender y qué en código

**Criterio:** en Blender, lo que es **autoral y fijo**, es decir, lo que se anima a mano y siempre se ve igual (un personaje, un gesto, un movimiento de cámara pegado a un cuerpo). En código, lo que **depende de datos o del scroll**, se repite miles de veces o cambia de aspecto (fuego del valle, terreno, humo, color).

| Pieza | Dónde | Por qué |
|---|---|---|
| **Bombero: modelo, rig y animaciones** (buscar, sobresalto, sacar la tableta, mirar al horizonte) | **Blender** | Animar un cuerpo a mano en código es inviable. En Blender se ve y se corrige en el acto |
| **Tableta** (modelo y pantalla como objeto aparte) | **Blender** | Modelo sencillo. La pantalla queda lista para que la web le ponga el mapa |
| **La llamarada del Acto I** (forma y movimiento) | **Blender** | Es un gesto único y coreografiado con el sobresalto. Con *shape keys* se exporta a glTF |
| **Cámara de los Actos I y II** | **Blender** | Va pegada al cuerpo (hombro, sobresalto, cámara en mano). Animada junto al personaje, siempre cuadra |
| **Escenario cercano** (los 30 m alrededor: suelo, piedras, matorral, troncos) | **Blender** | Es lo que se ve de cerca y necesita más detalle que el terreno generado |
| **Especies de vegetación** (encina, pino, jara, retama, tronco quemado) | **Blender** (modelo) + **código** (reparto y fuego) | Se ganan modelos mejores, pero la web los sigue repartiendo y quemando por instancias |
| Terreno, valle, incendio, isócronas, previsión | **Código** | Salen de datos (y algún día de una simulación real del motor) |
| Humo, niebla, ceniza, pavesas | **Código** | Partículas y *shaders*; lo volumétrico de Blender no se exporta |
| Paso de ceniza a color, onda de color, grano, fundido a negro | **Código** | Postproceso: los mismos modelos sirven para los dos estados (por eso en Blender se modela **en color**) |
| Luz del frontal y de la pantalla, iluminación general | **Código** | Tiene que reaccionar al scroll y al estado |
| Pantalla de la tableta (mapa vivo e interfaz) | **Código** | Mapa en vivo; la interfaz va a rehacerse |
| Ritmo, textos, sonido, sincronización con el scroll | **Código** | El JSON de eventos de Blender marca los fotogramas clave |

El encargo detallado para la sesión de Blender, con medidas, nombres, colores, fotogramas, formato de exportación y cómo comprobarlo, está en **`encargo_blender.md`**.
