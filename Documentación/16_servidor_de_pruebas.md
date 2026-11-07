# 16 · El servidor de pruebas en la red local

**En una frase:** el equipo de desarrollo (Windows con WSL) sirve la API y las apps de Centinela en el puerto 8120 a los demás ordenadores de la misma red, en modo demostración, para que quien desarrolla la interfaz pruebe contra el motor actual (v27) sin tocar el servidor de producción.

```mermaid
flowchart LR
    PC1["Portátil de desarrollo<br/>(app en su puerto, p. ej. 5173)"] -->|"http://IP:8120/api/…"| WIN
    PC2["Otro ordenador o móvil<br/>de la misma red"] -->|"http://IP:8120/v3/"| WIN
    subgraph EQ["Equipo de pruebas"]
        WIN["Windows<br/>cortafuegos: 8120 en red privada<br/>reenvío 8120 → WSL"] --> WSL["WSL Ubuntu<br/>API (uvicorn 0.0.0.0:8120)<br/>motor v27 · datos · cachés"]
    end
    WSL --> OM["Open-Meteo, satélites, IGN<br/>(internet)"]
```

## 1. Qué es y qué no es

- **Es** la misma API de producción (`api/main.py`), con el motor de la documentación (v27) y las mismas apps, ejecutándose en el equipo de desarrollo.
- **Va siempre en modo demostración.** Los avisos de la app de vecinos son de prueba y no dan alertas reales. La IA externa de fotos está apagada. El script de arranque se niega a arrancar si `.env` activa alguna de las dos cosas.
- **Tiene CORS abierto.** Una app servida desde otro equipo u otro puerto puede llamar a la API.
- **No es** el servidor de producción: ese sigue en la v20 y solo lo despliega Juan Carlos.
- **No hace la respuesta automática al satélite ni el riesgo FWI diario** (son tareas aparte). En pruebas, las alertas se crean con simulacros (documento 15, apartado 8).
- **Solo es para la red local** (casa, oficina). No se abre a internet: no tiene usuarios ni contraseñas, y los datos son privados.

## 2. Arrancarlo (en el equipo de pruebas)

En Ubuntu (WSL), como fichero. `<carpeta del proyecto>` es la carpeta del código en Windows vista desde WSL, del tipo `/mnt/c/…/CENTINELA NEW VERSION`:

```bash
bash "<carpeta del proyecto>/herramientas/servidor/servidor_pruebas.sh" arrancar
```

Lo que hace:
1. Copia el código de Windows a la copia de trabajo de WSL (`herramientas/wsl/sincroniza.sh`).
2. Comprueba que no están puestos los avisos reales ni la IA externa.
3. Reinicia la API escuchando en todas las interfaces (`0.0.0.0:8120`), con CORS abierto.
4. Dice si responde y su IP dentro de WSL.

Otras órdenes del mismo script: `estado` (si está en marcha y abierta a la red) y `parar`.

Por dentro usa `ctl.sh` con dos variables: `CENTINELA_HOST=0.0.0.0` (por defecto `127.0.0.1`, solo este equipo) y `CENTINELA_CORS=*` (por defecto, apagado).

## 3. Abrirlo a la red (una vez, y tras reiniciar WSL)

WSL tiene su propia red interna, así que Windows tiene que reenviar el puerto y dejarlo pasar por el cortafuegos. Lo hace un script que **ejecuta una persona en PowerShell como administrador**, porque cambia el cortafuegos:

```powershell
powershell -ExecutionPolicy Bypass -File "<carpeta del proyecto>\herramientas\servidor\abrir_red_local.ps1"
```

- **Reenvío:** el puerto 8120 de Windows pasa a la IP de WSL (`netsh interface portproxy`).
- **Cortafuegos:** una regla que permite el 8120 **solo en redes de tipo «Privada»**. Si la wifi de la oficina está como «Pública», la regla no vale. Se cambia en Configuración → Red e Internet → la red → Tipo de perfil de red: Privada (solo en redes de confianza).
- **Direcciones:** al final enseña las direcciones que hay que dar a los demás, del tipo `http://192.168.1.35:8120/v3/`.
- **La IP de WSL cambia cada vez que WSL se reinicia** (al apagar el equipo o tras `wsl --shutdown`). Entonces hay que volver a ejecutar el script.

Para cerrarlo a la red: `cerrar_red_local.ps1`, también como administrador. El servidor sigue funcionando en el propio equipo.

## 4. Conectarse desde otro ordenador

Con la dirección que dio el script (ejemplo: `192.168.1.35`):

| Qué | Dirección |
|---|---|
| ¿Responde? | `http://192.168.1.35:8120/api/health` → `{"ok":true,…}` |
| Documentación interactiva de la API | `http://192.168.1.35:8120/api/docs` |
| Apps actuales | `http://192.168.1.35:8120/v3/` (consola, tableta, app de vecinos, demo) |
| Consola anterior, con «Simular desde un punto» | `http://192.168.1.35:8120/consola/` |
| Esta documentación | `http://192.168.1.35:8120/documentacion` |

En una app en desarrollo, la dirección de la API va en una variable de configuración (por ejemplo `VITE_API=http://192.168.1.35:8120`) y no fija en el código, para cambiarla al pasar a producción.

**Los móviles:** la app de vecinos usa la cámara, el GPS y la brújula, y los navegadores solo los dan en páginas seguras (`https`) o en `localhost`. Con `http://192.168.…` se puede ver la app, pero no hacer fotos ni tomar la posición. Para probar eso hace falta un certificado (fuera de este servidor de pruebas) o probarlo en el propio equipo.

## 5. Límites que hay que conocer

- **El equipo tiene que estar encendido**, sin suspenderse, y con WSL en marcha.
- **Cupo de Open-Meteo:** cada simulación nueva pide la meteorología de 5 modelos. Las repetidas salen de la caché (documento 15, apartado 3.3). Entre todos, no lanzar decenas de simulaciones nuevas seguidas.
- **Límites por IP compartidos:** todos los ordenadores llegan con la IP del equipo de pruebas, así que el límite de 12 simulaciones cada 10 min es para todos juntos.
- **Dos simulaciones a la vez como mucho:** la tercera espera.
- **De noche puede estar corriendo la calibración de pesos** (`tests/ascuas/calibra`, varias noches). Usa casi toda la memoria, así que mientras corra no se simula. Lo más seguro es parar el servidor esa noche (`servidor_pruebas.sh parar`).
- **Zona:** las simulaciones de la API, en Extremadura y alrededores (longitud −7,6 a −4,6; latitud 37,9 a 40,6).

## 6. Si algo falla

| Síntoma | Qué mirar |
|---|---|
| Desde el propio equipo va y desde otro no | ¿Se ejecutó `abrir_red_local.ps1` después del último reinicio de WSL? ¿La red es «Privada»? ¿Están los dos en la misma red (no en la de invitados)? |
| `servidor_pruebas.sh estado` dice «solo este equipo» | Se arrancó con `ctl.sh` a secas: volver a `servidor_pruebas.sh arrancar` |
| La app de otro equipo da error de CORS | Arrancar con `servidor_pruebas.sh` (pone `CENTINELA_CORS=*`), no con `ctl.sh` |
| `503` al simular | Open-Meteo no responde o se acabó el cupo: esperar unos minutos |
| `429` | Límite por IP (compartido): esperar 10 min |
| `/api/riesgo` da 503 | Normal en pruebas: el riesgo FWI lo calcula una tarea diaria (`engine/risk_daily.py`) que aquí no corre |
| Lo que pasa en el servidor | Registro: `~/centinela2/logs/api.log` en WSL |

## 7. La central del centro de mando y la pantalla de drones contra el motor (01/11/2026)

**La central** (`central/` de la rama `frontend-central` de Dani) es ahora la pantalla principal (Juan, 01/11: «reemplaza el visor actual con lo que vería el centro de mando en la realidad»): el visor del motor tal cual, con los drones encima (botón «Drones»: panel, minimapa, rutas, térmica, foto alta), bomberos y PMA simulados que se mueven como por GPS, los medios del INFOEX y el viento sobre el relieve. Se pone en marcha con `interfaz_dani/` (`prepara.sh` una vez; `arranca.sh central arrancar` en WSL) y se abre en `http://127.0.0.1:8780/`. Va contra **el visor del 8130** (`--visor`: incendios del banco, Sentinel-2, progreso real) y, de reserva, contra el servidor de pruebas del 8120 (`--motor-api`).

- **El recálculo desde los drones:** en cuanto un dron acaba el barrido de 360° de una foto alta, y al aterrizar el último, la central manda lo que han visto (`POST /api/dron/a_motor` con `sim`, el trabajo que se ve) al `POST /api/trabajos/{id}/recalcular` del visor (documento 07, apartado 3.1) y espera; la previsión nueva se carga sin mover la cámara ni parar los vuelos, con el frente en azul, la nota del antes y el después y un aviso con las cifras. Sin visor (`--motor-api` solo), lo mismo por `POST /api/simular` con `observado` y `previa` (apartado 3.6 del documento 15); si la observación cae fuera de la simulación, una simulación nueva desde lo visto, como hacía Dani.
- **Prueba de punta a punta** (`tests/regresion/central_e2e.py`, 01/11/2026; Cáceres 2025, 278488, meteorología en caché): la simulación del banco pedida por la central tardó 46 s (15.586 ha a las 24 h); lo que el satélite había visto hasta +6 h, mandado como si lo hubiera visto un dron a las +4,5 h, volvió como recálculo en 36 s: 374 ha observadas frente a las 3.960 ha que daba la simulación a esa hora (3.245 ha descartadas); a las 24 h, de 15.586 a 10.971 ha (mediana de 6 escenarios). El trabajo nuevo se lee por la central y por el visor con la misma hora de inicio y el mismo horizonte; una observación a +27 h se rechaza (`400`). La página carga sin errores de consola con el bloque «Frente observado» y el botón «Drones».

**La demo de drones sola** (`drones/` de la misma rama; `arranca.sh drones arrancar`, puerto 8770) se prueba contra el servidor de pruebas. Con `--motor-api http://127.0.0.1:8120`:
- **«Iniciar incendio»** pide al motor una simulación nueva de 6 h desde donde se pulsa, como simulacro (gasta cupo de Open-Meteo: 5 modelos y la rejilla de viento);
- **lo que ven los drones** (la foto alta en cuanto se hace, y lo de todos al aterrizar el último) va a `POST /api/simular` con `observado` y `previa` (documento 15, apartado 3.6): el recálculo con un frente observado, sin cupo. La pantalla carga la previsión nueva sin parar los vuelos y avisa con las cifras;
- **`?sim=<clave>`** en la dirección abre una simulación ya calculada (un incendio del banco con la meteorología en caché, sin cupo).

**Prueba de punta a punta** (`tests/regresion/drones_e2e.py`, 01/11/2026; Cáceres 2025, 278488, desde el punto, 24 h, sin Sentinel-2): la demo toma la simulación base del motor, manda a `/api/dron/a_motor` lo que el satélite había visto hasta +6 h como si lo hubiera visto un dron a las +4,5 h, y el motor devuelve el recálculo en 46 s: 303 ha observadas frente a las 6.650 ha que daba la rejilla a esa hora; a las 24 h, de 13.935 a 10.731 ha (mediana de 6 escenarios). La rejilla nueva llega por la demo y la pantalla abriría la recalculada. Las 67 pruebas de Dani pasan con el parche. Lo que falta por ver es la pantalla en un navegador normal con los drones volando (el de la sesión que lo hizo no cargaba el mapa del IGN).

| Síntoma | Qué mirar |
|---|---|
| «Sin motor» en el botón | La demo no se arrancó con `--motor-api` (`arranca.sh` lo pone) |
| «El motor está ocupado» | Otra simulación en marcha en la demo (una cada vez) o `429` del motor |
| El recálculo no entra y la demo pide una simulación nueva | La observación cae fuera de la simulación (ya acabó): `a_motor.dentro_de` |
| Lo que pasa en la demo | `~/centinela2/logs/drones_demo.log` |
