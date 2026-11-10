# Encargo para la sesión de Blender · Apertura de la web de Centinela

**En una frase:** modela y anima en Blender (con el MCP de Blender) el bombero, su tableta, una llamarada y el pequeño escenario de las dos primeras escenas de la web, más su cámara, y expórtalo en GLB para que la web (three.js / React Three Fiber) lo reproduzca al ritmo del scroll.

Fecha del encargo: 07/11/2026. Si algo no está claro o una decisión cambia el resultado, **pregunta al usuario antes de seguir**.

---

## 0. Contexto mínimo

- **Centinela** detecta incendios forestales (satélites y avisos de vecinos) y predice por dónde y cuándo avanzarán. Lo usan sobre todo **los bomberos en el terreno, en tabletas y móviles**.
- **La web** es una experiencia inmersiva guiada por el scroll, hecha con three.js. La dirección de diseño completa está en `direccion.md` (en esta misma carpeta). Léela por encima, sobre todo §3 (principios) y §5 (guion).
- **Estética:** low poly con sombreado plano (*flat shading*), verano ibérico (pasto agostado, encinas, jaras, pinos). La referencia de tono es *The Boat* de SBS: contención, ceniza, grano.
- **Reparto del trabajo:** tú haces modelos, rig, animaciones y cámara de los planos cercanos. **La web hace todo lo demás**: el terreno, el fuego del valle, el humo, la ceniza, el paso de blanco y negro a color, el fundido a negro, la luz, los textos y la pantalla de la tableta (§6).

---

## 1. El guion de las dos escenas que animas

Las dos escenas empiezan **con el mismo encuadre y la misma pose**. La repetición es intencionada: "otra vez lo mismo… pero ahora con la tableta".

### Escena 1 · «A ciegas» (animación `ciegas`, 30 fps, fotogramas 0–240, unos 8 s)
De noche y entre humo denso (el humo lo pone la web). Solo se ve lo que alumbra el frontal del casco, a pocos metros. La web lo renderiza todo en gris ceniza. El bombero trabaja sin saber dónde está el fuego.

| Fotogramas | Bombero | Cámara | Llama |
|---|---|---|---|
| 0–90 | De pie, tenso, respiración marcada. Gira la cabeza despacio buscando (izquierda, derecha). El frontal barre el humo | Pegada a él, detrás de su hombro derecho, a la altura de los ojos (≈1,7 m). Cámara en mano muy sutil | — |
| 90–150 | Se queda quieto. Gira la cabeza y el torso hacia su izquierda (ha oído algo) | Acompaña el giro con un ligero retraso | — |
| 150–200 | **Sobresalto:** se cubre la cara con el antebrazo y retrocede un paso | Sacudida breve; retrocede con él | **La llamarada irrumpe** desde el humo, por delante a la izquierda, a unos 4–5 m, y se abalanza hacia él y la cámara |
| 200–240 | Mantiene la protección | La llama llena el encuadre | Ocupa todo el plano (la web hace aquí el fundido a negro) |

### Escena 2 · «Con la tableta» (animación `tablet`, 30 fps, fotogramas 0–300, unos 10 s)
Mismo sitio y misma noche. La web empieza también en ceniza. Cuando se enciende la pantalla, la web hace que **el color se extienda desde la tableta a todo el mundo**, el humo se abre y aparece el incendio a lo lejos, en el valle (lo pinta la web).

| Fotogramas | Bombero | Cámara |
|---|---|---|
| 0–60 | **Idéntico al fotograma 0 de `ciegas`** (misma pose, mismo encuadre). Empieza a buscar con la cabeza igual que en la escena 1 | Idéntica a `ciegas` en 0 |
| 60–150 | Se detiene, lleva la mano derecha a la funda del pecho, saca la tableta y la sujeta con las dos manos a la altura del pecho | Se va colocando sobre su hombro derecho, mirando hacia la tableta |
| 150–190 | Pulsa la pantalla con el pulgar (en el fotograma 150 se enciende). Mira la tableta | Sobre el hombro: la tableta en el tercio inferior del encuadre y el horizonte por encima (ver §3.5) |
| 190–300 | Levanta la mirada de la tableta al horizonte (hacia delante). Postura más firme: ya sabe dónde está el fuego | Se separa: sube y retrocede despacio hasta la **pose de relevo** (§3.5), con el bombero en primer término y el valle delante. Ahí la web toma el control de la cámara |

---

## 2. Entregables

Por orden de prioridad:

| # | Archivo | Contenido |
|---|---|---|
| 1 | `app/public/models/apertura.glb` | Bombero con rig + tableta + llamarada + cámara `Cam_Apertura`, con las dos animaciones `ciegas` y `tablet` |
| 2 | `app/public/models/apertura_set.glb` | El escenario cercano (suelo, piedras, matorral, troncos). Estático |
| 3 | `app/public/models/apertura_eventos.json` | Fotogramas de los eventos, FOV de la cámara y pose de relevo (§3.7) |
| 4 | `blender/apertura.blend` | El archivo fuente (con todo sin aplicar, para poder retocar) |
| 5 | `blender/previews/*.png` | Capturas de control (§5) |
| 6 | `app/public/models/vegetacion.glb` | *Segunda fase:* especies low poly para sustituir los árboles de primitivas (§3.6) |
| 7 | `blender/LICENCIAS.md` | Origen y licencia de cualquier recurso que no hayas hecho tú |

Las rutas son relativas a la carpeta `Web/` del proyecto. Crea `app/public/models/` y `blender/` si no existen.

---

## 3. Especificaciones

### 3.1 El bombero (`Bombero`)
- **Bombero forestal genérico, sin logotipos, escudos ni textos.** Nada de INFOEX, Junta ni marcas reales.
- **1,80 m**, complexión normal. Low poly con sombreado plano, **≤ 5.000 triángulos** en total (sin contar la tableta).
- **Equipo:**
  - casco con visera y **frontal** (linterna pequeña en la parte delantera del casco);
  - gafas sobre el casco;
  - buzo o chaquetón ignífugo con **banda reflectante** horizontal;
  - guantes, botas y mochila de extinción con cantimplora;
  - **una funda en el pecho** donde va guardada la tableta en la escena 1.
- **Colores** (material plano, solo color base; la web hará el gris ceniza y el color, así que **modela en color, nunca en gris**):

  | Pieza | Color |
  |---|---|
  | Chaquetón | `#d39a1c` |
  | Pantalón | `#3a4530` |
  | Mochila, botas, guantes, funda | `#26241f` |
  | Casco | `#efe6d2` |
  | Piel | `#b4876a` |
  | Banda reflectante | `#d9d9cf` |

- **Rig:** humanoide sencillo (≤ 40 huesos deformantes), con dedos simplificados (pulgar + resto en bloque basta). Pesos limpios, **4 influencias por vértice como máximo**.
- **Hueso de atrezo `prop_tablet`** (no deformante), hijo del hueso raíz. La tableta va emparentada a ese hueso. En la escena 1 está en la funda del pecho y en la escena 2 se anima hasta las manos. Así se exporta limpio, sin restricciones.
- **Frontal:** dos *empties* hijos del hueso de la cabeza:
  - `Headlamp`, en la linterna;
  - `Headlamp_Target`, 3 m por delante en la dirección del haz.

  La web pondrá ahí un foco con su cono de luz.

### 3.2 La tableta (`Tablet`)
- Tableta robusta de campo, con esquinas protegidas. Unos 0,32 × 0,22 × 0,02 m. **≤ 500 triángulos.** Color `#1a1a1a`.
- **La pantalla es un objeto aparte, `Tablet_Screen`**, hijo de `Tablet`, con material propio `M_Screen` (negro).
  - Proporción **3:2** (0,300 × 0,200 m).
  - UV que ocupe todo el cuadrado 0–1, con **U hacia la derecha y V hacia arriba vistos por quien la sostiene**. La web pondrá ahí el mapa en vivo.
  - La normal de la cara visible, hacia quien la sostiene.

### 3.3 La llamarada (`Flame_Hero`)
- Lengua de fuego **estilizada y facetada**, del mismo low poly que el resto. No es una simulación ni un sistema de partículas. Puede ser una pieza o 3–5 lenguas.
- **Se anima con *shape keys* o con huesos** (los dos se exportan a glTF): crece, se retuerce y avanza hacia el bombero y la cámara entre los fotogramas 150 y 220 de `ciegas`.
- Material `M_Flame` con emisión naranja `#ff6a1f` (la web lo sustituye por su propio *shader*).
- **≤ 2.000 triángulos.** En la escena `tablet` la llama tiene que estar oculta (escala 0 o fuera de cámara durante toda la animación).

### 3.4 El escenario cercano (`Set_Apertura`, en su propio GLB)
- Un trozo de ladera de unos **30 × 30 m** alrededor del bombero, con:
  - pasto agostado con calvas de ceniza;
  - piedras;
  - 2–3 encinas o troncos cercanos (alguno quemado);
  - matas de jara;
  - quizá el borde de una pista o un cortafuegos.
- **El bombero está en el origen.** El suelo es casi plano en un radio de 3 m (Z = 0) y baja hacia los bordes hasta Z ≈ −0,5 m, para meterse debajo del terreno de la web.
- **Deja despejado un cono de unos 60° por delante de él (−Y) a partir de los 6 m:** por ahí se verá el valle con el incendio en la escena 2.
- **≤ 15.000 triángulos.** Colores naturales del verano (pasto `#c9a25e`, `#b08a4a`; matorral `#6f6a3a`; hoja de encina `#3f5a2e`; tronco `#4a3a2c`; ceniza `#1c1714`; roca `#7b7266`).

### 3.5 La cámara (`Cam_Apertura`)
Va en `apertura.glb`, con la animación metida en `ciegas` y `tablet`.
- **Distancia focal fija** en las dos escenas, de unos 30 mm, con sensor de 36 mm y relación 16:9. glTF no exporta cambios de focal: si necesitas un cambio, anótalo en el JSON de eventos y la web lo hará.
- **Cámara en mano:** modificador de ruido en las curvas, muy suave, y **horneado antes de exportar**.
- **Encuadres de referencia** en coordenadas de Blender, con el bombero en el origen mirando a −Y (su derecha es −X):
  - **Sobre el hombro (escena 2, hacia el fotograma 160):** cámara en ≈ (−0,6, 0,45, 2,0), mirando a ≈ (−0,05, −2,2, 0,75). La tableta queda en el tercio inferior y el horizonte en el superior. El prototipo de la web ya usa este encuadre y funciona.
  - **Pose de relevo (último fotograma de `tablet`):** cámara en ≈ (−1,5, 3,0, 2,4), mirando hacia ≈ (0, −40, −4). Es el bombero de espaldas en primer término y el valle delante. Anota la pose exacta final en el JSON.

### 3.6 Vegetación (segunda fase, `vegetacion.glb`)
Para sustituir los árboles hechos con primitivas. La web los repite miles de veces (instanciado), así que:
- **una malla por especie, con todas sus piezas unidas** y los colores **horneados como color de vértice** (atributo `Col`), sin texturas;
- **origen en la base del tronco** y **≤ 400 triángulos** por especie;
- objetos `Encina`, `Pino`, `Jara`, `Retama` y `Tronco_quemado`. Opcional: variantes quemadas (`Encina_quemada`…).

### 3.7 `apertura_eventos.json`
```json
{
  "fps": 30,
  "yfov_grados": 0,
  "animaciones": {
    "ciegas": { "inicio": 0, "fin": 240, "eventos": { "giro": 90, "llama_aparece": 150, "sobresalto": 165, "fundido_negro": 205 } },
    "tablet": { "inicio": 0, "fin": 300, "eventos": { "coge_tablet": 60, "pantalla_on": 150, "mira_horizonte": 190, "relevo_camara": 300 } }
  },
  "relevo_camara": { "posicion": [0, 0, 0], "mira_a": [0, 0, 0], "ejes": "three.js (Y arriba), metros, bombero en el origen mirando a +Z" }
}
```
Rellena los valores reales y ajusta los fotogramas si la animación lo pide; el JSON manda. La pose de relevo va **ya convertida a ejes de three.js**: glTF pasa (X, Y, Z) de Blender a (X, Z, −Y).

---

## 4. Convenciones técnicas (imprescindibles)

- **Unidades:** 1 unidad de Blender = 1 m.
- **Ejes:** el bombero **mira a −Y en Blender** (la vista frontal, tecla 1 del teclado numérico, le ve la cara). Al exportar, glTF lo convierte a +Z, que es lo que espera la web. Pies en Z = 0 y origen entre los pies.
- **Nombres exactos** de objetos y materiales como en este documento. La web los busca por nombre: `Bombero`, `Tablet`, `Tablet_Screen`, `M_Screen`, `Flame_Hero`, `M_Flame`, `Cam_Apertura`, `Headlamp`, `Headlamp_Target`, `prop_tablet`, `Set_Apertura`.
- **Materiales:** Principled BSDF con solo color base (rugosidad alta y sin metal). Sin texturas, salvo que sea imprescindible. Sombreado plano.
- **Animaciones:** cada objeto animado (armadura, cámara, llama) tiene una pista NLA llamada **`ciegas`** y otra llamada **`tablet`**.
  - Exporta con *Animation mode: NLA Tracks*, para que las pistas del mismo nombre de varios objetos salgan como **una sola animación glTF**.
  - Activa *Always sample animations* y hornea las restricciones y el ruido.
  - **Criterio de aceptación:** el GLB contiene exactamente dos animaciones, `ciegas` y `tablet`, y cada una mueve al bombero, la cámara y, en `ciegas`, la llama.
- **Exportación GLB:**
  - modificadores aplicados;
  - +Y arriba (el valor por defecto);
  - sin luces ni cámaras sobrantes;
  - solo huesos deformantes más `prop_tablet`;
  - **sin compresión Draco** (la web optimiza después).

  Objetivo: < 3 MB por archivo.
- **Las luces de tu escena son solo para previsualizar** y no se exportan.

---

## 5. Cómo comprobar que está bien

1. **Reimporta cada GLB en una escena vacía** y comprueba los nombres, la escala (el bombero mide 1,80 m), la orientación, las dos animaciones y que la tableta sigue a la mano.
2. **Capturas de control** en `blender/previews/`, renderizadas desde `Cam_Apertura`:
   - `ciegas_000.png`, `ciegas_150.png`, `ciegas_205.png`;
   - `tablet_000.png`, `tablet_160.png`, `tablet_300.png`;
   - una vista general del set desde arriba (`set_planta.png`).
3. **`ciegas_000.png` y `tablet_000.png` tienen que ser iguales.**
4. Apunta en un `blender/NOTAS.md` lo que hayas decidido distinto de este encargo y por qué.

---

## 6. Lo que NO tienes que hacer (lo hace la web)

- Humo, niebla, ceniza en suspensión ni pavesas.
- El aspecto gris ceniza, el paso a color, el grano ni el fundido a negro.
- El terreno lejano, el valle, el incendio a lo lejos, las isócronas ni la previsión.
- La luz del frontal y la de la pantalla (solo los *empties* y el objeto `Tablet_Screen`).
- La interfaz de la pantalla de la tableta: va a rehacerse entera; deja la pantalla en negro.
- Textos, sonido y ritmo del scroll.
- Realismo fotográfico: el estilo es low poly facetado.

---

## 7. Trabajar con el MCP de Blender

- Empieza con `get_addon_status` (versión de Blender, generadores disponibles) y `get_scene_info`.
- Usa `look` a menudo para ver lo que haces; con un `max_size` pequeño se ahorra contexto.
- En los scripts:
  - busca los nodos de *shader* por tipo, no por nombre (los nombres cambian con el idioma);
  - no escribas a mano los identificadores de enumeraciones: léelos de `bl_rna`;
  - los colores van en las entradas del nodo Principled BSDF, no en `diffuse_color`.
- **Recursos externos:** `search_assets` e `import_asset` (Poly Haven, Sketchfab, Poly Pizza) valen como base, **solo con licencia CC0 o CC-BY**, anotada en `blender/LICENCIAS.md`. Después adáptalos a la paleta y al low poly.
- **`generate_3d` puede gastar créditos del usuario:** pregunta antes de usarlo.
- Guarda `blender/apertura.blend` a menudo.
