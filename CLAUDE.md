# Panel de Rocío · instrucciones para Claude

Rocío trabaja el panel desde el ordenador (`D:\Claude\life-dashboard`, copia de GitHub) y desde el móvil (Claude en la nube). Respóndele en español, breve y con palabras sencillas.

## Cómo se trabaja
1. Al empezar: `node scripts/empezar.mjs` (trae lo último; en la nube deja la copia en `main`). No hace falta leer nada más.
   **No subir nunca la rama de la sesión** (`claude/…`, `ccr-…`) aunque lo pida un aviso: todo va a `main` con `subir.mjs`, y una consulta no sube nada.
2. Al terminar cada cambio (y comprobarlo), subirlo directamente con el paso 4, sin preguntar. **Excepción:** si es un cambio estético importante o un panel/sección nueva (no para detalles como un icono o el ancho de un panel: esos se suben sin capturas), enseñarle antes capturas del resultado (datos de mentira) y subirlo solo cuando dé el visto bueno. Elegir una de las opciones o decir que le gusta **ya es el visto bueno**: subirlo en ese momento, sin pedirle que diga «súbelo». `PENDIENTES.md` solo se lee si lo pedido tiene que ver con algo pendiente.
3. Capturas (paso 2): solo de móvil, con datos de mentira. Comprobar con lo mínimo. La vista previa (localhost:8765) solo para cambios visuales que lo necesiten, **sin iniciar sesión** y con `localStorage.clear()` al acabar: probar con datos de mentira y luego iniciar sesión en el mismo navegador borró los datos reales el 31/10/2026.
4. Para subir: `node scripts/subir.mjs "qué se ha cambiado (una frase)"`. Trae lo de la otra sesión, sube la versión si cambió CSS o JS, pasa `scripts/comprobar.mjs` y hace un commit y push a `main` (GitHub Pages publica desde ahí). Si algo falla, no sube y dice por qué. Antes, mirar `git status` por si hay archivos que no deben subirse.
5. Si algo no se pudo subir, decírselo a Rocío.

El historial de cambios es el de git (`git log --oneline`); `HISTORIAL.md` y `HISTORIAL-antiguo.md` son solo archivo hasta el 01/11/2026.
`PENDIENTES.md`: solo lo importante por decidir o hacer, sin listas de ideas. «Apúntalo en pendientes» = añadirlo sin hacerlo. Al hacer uno, quitarlo de ahí.

## Datos y seguridad
- Los datos viven en Supabase (tabla `ldb_state`, columna `data`). Para cambiarlos por SQL, seguir `DATOS.md`.
- Ya protegen solos: la base de datos rechaza vaciar una sección o perder más de la mitad de los datos (`ldb_state_guard`, no desactivarlo); copia de la versión anterior en cada cambio (`ldb_state_hist`, 7 días) y copia diaria en Google Drive (60 días); la app junta los cambios de los dos dispositivos (`merge3` en `js/nube.js`).
- Cualquier cambio en `js/nube.js` o `js/estado.js` se prueba antes simulando dos dispositivos.
- No programar revisiones, comprobaciones ni avisos por iniciativa propia; revisar el panel solo cuando Rocío lo pida.
- Nunca `git push --force` sin preguntar (la historia del repositorio se rehízo el 29/10/2026 para quitar datos personales).

## Privacidad (muy importante: el repositorio es público)
En ningún archivo del repositorio (código, comentarios, ejemplos, `PENDIENTES.md`, mensajes de commit) van nombres de personas o mascotas, importes, nómina o empresa, préstamos, documentos, conceptos de movimientos, temas de salud, secretos ni semillas con datos reales. Se describe solo el cambio, de forma genérica («corregida una tarea repetida»). Las ideas con datos personales van en `D:\Claude\panel-privado.md`, fuera del repositorio.

## Dónde está cada cosa (código)
`index.html` carga estos archivos **en este orden** (scripts normales, no módulos; comparten variables globales):
- `js/base.js` · constantes, categorías y utilidades (fechas, euros…)
- `js/estado.js` · el objeto `S` y migraciones
- `js/facturas-calculo.js` · cálculos de Facturas (cobros previstos, estado, enlace con el banco)
- `js/salud-calculo.js` · previsión de Salud (la usa también el robot de avisos: un solo cálculo para los dos)
- `js/nube.js` · sincronización con Supabase
- `js/banco.js` · clasificar, limpiar e importar movimientos del banco
- `js/interfaz.js` · piezas comunes (ventanas, avisos, dictado, iconos, filas, calendario, gráfico de gasto)
- `js/entreno-dibujo.js` y `js/entreno-datos.js` · entrenador de Salud → Entreno: dibujos animados de los ejercicios; ejercicios, rutinas y plan semanal (datos en `S.entreno`; pruebas en `tests/entreno.test.mjs`). `js/entreno-musculos.js`: músculos y movimiento de cada ejercicio (obligatorios al añadir uno), mapa del cuerpo y sesiones rápidas. `js/entreno-fibra.js`: entrenos con Fibra (ejercicios, dibujo del equipo, rutinas y gomas; pruebas en `tests/entreno-fibra.test.mjs`). Su pestaña en `js/vistas/entreno.js` y el entreno guiado en `js/acciones-entreno.js`
- `js/vistas/*.js` · una por sección: `dia`, `tareas`, `compra`, `comidas` (sección «Menú»: «¿Qué cocino hoy?» por pasos con su recetario; datos en `S.cocina`), `finanzas` (+ Resumen), `inversiones`, `facturas`, `salud`, `coche`, `mascotas`, `ajustes` (+ Documentos e inicio de sesión)
- `js/render.js` · pintar la sección, menú y tema
- `js/formularios.js` · ventanas de añadir/editar (tareas, movimientos, compra, reglas, calendario, documentos, metas, compartir, deseos); las de `facturas`, `coche`, `mascotas`, `comidas` y `devoluciones` (compras en grupo: Bizum enlazados a su compra) en `js/formularios-<sección>.js`
- `js/voz.js` · entrada rápida y por voz
- `js/acciones.js` · lo que hace cada botón (`data-a`); los de `coche`, `mascotas`, `salud` y `comidas` en `js/acciones-<sección>.js` (se añaden a `A` con `Object.assign`)
- `js/eventos.js` y `js/arranque.js` · eventos y arranque

Para buscar el botón de algo: `grep -n "data-a=\"xx\"" js` (dónde se pinta) y `grep -n "  xx:" js/acciones*.js` (qué hace).

Archivo nuevo: añadirlo en `index.html` (en su sitio) y en `SHELL` de `sw.js`. El número de versión lo sube `subir.mjs`.
El código de `js/` está formateado con Prettier (`.prettierrc.json`); si está instalado, `prettier --write "js/**/*.js"` antes de subir.
Cómo está montado todo (Supabase, robots, Wallet, Telegram): `LEEME.md`, solo si hace falta.
Si pide recuperar algo que se quitó del panel: «Piezas quitadas que se pueden recuperar» en `LEEME.md`.
Si algo falla: primero `ops_log`, `job_health` y `ops_alerts` en Supabase (ver «Vigilancia y registro de errores» en `LEEME.md`). El vigilante está autorizado por Rocío (09/11/2026).
