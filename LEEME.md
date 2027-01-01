# Panel de Rocío (Life Dashboard)

App personal (tareas, compra, dinero, facturas, salud, documentos) que funciona en el móvil y en el ordenador con los mismos datos. Todo con servicios gratuitos.

**Banco desde el 04/11/2026:** entra por Enable Banking (conexión directa, «Sincronizar banco», 4 veces al día). Wallet está en pausa (tarea `sync-wallet` de pg_cron desactivada, sin borrar). El esquema de abajo es el de Wallet.

```
GitHub Pages ──► la app (HTML + js/) ◄──► Supabase (datos + login)
                                              ▲
Wallet (BudgetBakers) ◄── conecta con el banco │
        ▲                                     │
GitHub Actions «Sincronizar banco (Wallet)» ──┘   (la lanza Supabase 5 veces al día)
GitHub Actions «Avisos de tareas» ──► Telegram    (la lanza Supabase cada 15 min)
```

Cómo se trabaja con Claude en este proyecto (historial, pendientes, cuándo se sube): ver `CLAUDE.md`.

---

## Piezas

### Supabase (datos y login)
- Tablas en `supabase/schema.sql`:
  - `ldb_state`: todo el panel en un único JSON (columna `data`). Cada cambio lleva un `_ts` nuevo para que la app no lo sobrescriba.
  - `bank_tx` y `bank_pending`: movimientos del banco, ya confirmados y aún sin confirmar. Los escribe la sincronización y la app los recoge al abrirse.
  - `bank_connections`: una fila por conexión con un banco (`openbank` para Finanzas; `trade-republic` y `bankinter` para las cuentas de ahorro de Inversiones, cada una en su panel): permiso, última sincronización, error y saldo. Ver `supabase/bancos.sql`. `bank_status` es ahora una vista de solo lectura de la fila `openbank` (para versiones antiguas de la app); la tabla de antes quedó guardada como `bank_status_old`.
  - `savings_daily` y `savings_tx`: saldo diario y movimientos de la cuenta de ahorro (intereses, aportaciones y retiradas). Van aparte de `bank_tx`, así que nunca se mezclan con los gastos. La app los junta con los apuntes a mano de `S.sav` al mostrar Inversiones (`savSnaps` en `js/vistas/inversiones.js`).
  - `task_reminders`: avisos de Telegram ya mandados (para no repetirlos).
  - `wallet_log`: a qué hora trae Wallet cada movimiento (solo fechas y horas).
  - `ldb_state_hist`: copia automática de la versión anterior del panel antes de cada cambio (se guardan 7 días). Para recuperar datos, ver `DATOS.md`.
- **Guardia de datos** (`ldb_state_guard`): la base de datos rechaza cualquier cambio que vacíe una sección con datos o pierda más de la mitad de tareas/movimientos/facturas/documentos, y no deja borrar el panel. Para hacerlo a propósito se manda `"_force": true` dentro de `data` (la app lo hace al confirmar).
- **`ldb_add_doc`**: función que solo añade un documento al panel (la usa el bot de documentos).
- **Coche desde Kia Connect** (`scripts/kia-km.py`, workflow `kia-km.yml`, lo lanza Supabase cada hora de 06:00 a 21:00 UTC, tarea `kia-km` de pg_cron, o a mano): entra en Kia Connect con la librería `hyundai_kia_connect_api` y lee el último estado guardado (no despierta el coche). Los km van a `ldb_car_km` (solo añade la lectura a `car.km`, `src: 'kia'`, si han subido); el estado (combustible, autonomía, cierre, ubicación) y los viajes (km, tiempo, velocidades y viajes por día; resumen por mes) van a `ldb_car_live`, que guarda `car.live` y junta `car.trips` (400 días). Las dos funciones están en `supabase/coche-km.sql`. Al lanzarlo a mano: «diag» enseña qué datos manda el coche (solo nombres) y «backfill» rellena los viajes de los últimos meses. Secretos de GitHub: `KIA_USER`, `KIA_PASSWORD` y, si la cuenta lo pide, `KIA_PIN`. Reutiliza la sesión de Kia de la vez anterior (tabla `ldb_kia_token`, sin usuario ni contraseña; si falla, inicia sesión de cero). Latido en `job_health` (`kia-km`). Botón «Actualizar» en Coche: la app llama a `ldb_car_refresh()`, que lanza el workflow con el token de Vault, como mucho cada 5 min.
- **Copia diaria fuera de Supabase:** un Google Apps Script de la cuenta personal de Google (`scripts/copia-drive.gs`, proyecto «Copia del panel») entra cada noche con la cuenta del panel y guarda un `.json` en la carpeta «Copias del panel» de Drive (60 días): el panel (`ldb_state`) y las tablas de apoyo (banco, ahorro, salud diaria, Wallet y registros de vigilancia). No copia `ldb_state_hist` ni las tablas de Dividir cuenta. Si falla una tabla de apoyo, guarda igualmente la copia y avisa por correo. Al cambiar el código hay que pegarlo de nuevo en Apps Script. El archivo se puede restaurar tal cual desde Ajustes → Copias de seguridad (prueba: `tests/restaurar-copia.test.mjs`); eso devuelve el panel (que ya lleva los movimientos recogidos), no las tablas de apoyo, que los robots vuelven a llenar con lo reciente. Si se cambia la contraseña del panel, hay que cambiarla también en las propiedades del script.
- **Salud de Google Health** (`scripts/google-health.gs` + manifiesto `scripts/google-health-appsscript.json`, otro Google Apps Script de la cuenta personal, enlazado al proyecto de Google Cloud «Panel salud» con Google Health API habilitada y la pantalla de consentimiento «En producción» para que el permiso no caduque a los 7 días): cada hora lee pasos, kcal, distancia del día, sueño (minutos, fases y horas de dormirse y despertar) y pulso en reposo de los últimos 10 días y los guarda en `health_daily`; los entrenos van a `health_exercise`, con su detalle en `det` (resumen de Google y pulso minuto a minuto, para la ficha que se abre al tocar un entreno; `historico()` no lo trae); en `health_status` deja la hora, el último error, la batería del reloj (de los dispositivos vinculados; solo para el aviso de Telegram) y la dirección de su app web, que es la que abre el botón «Sincronizar ahora» de Salud (el panel también la pide al abrir Salud si han pasado más de 5 min; esa solo lee ayer y hoy si la última completa terminó bien hace menos de 3 h). Google Health no acepta el token propio de Apps Script, así que usa un cliente OAuth «Aplicación web» del mismo proyecto (URI de redirección = la dirección `/exec` de la app web) y guarda su permiso en `REFRESH`. Propiedades del script: `EMAIL`, `PASSWORD`, `CLIENT_ID`, `CLIENT_SECRET`, `APP_URL` (la dirección `/exec`; desde el editor el script solo ve la `/dev`). Se implementa como app web (ejecutar como: yo · acceso: cualquier usuario), se ejecuta `conectar()` y se abre el enlace que deja en el registro, y una vez `instalar()` (sincronización cada hora). `historico()` (ejecutar a mano una vez) trae el último año en tramos de 14 días; la ventana «Histórico» de Salud lo enseña.
- **Bot de documentos por Telegram** (`scripts/telegram-documentos.gs`, otro Google Apps Script de la cuenta personal): cada minuto mira si se le ha mandado una foto o un PDF al bot, pregunta la carpeta con botones, lo guarda en la carpeta «Documentos» de Drive (varios archivos seguidos = un documento en su subcarpeta) y lo añade a Documentos del panel con `ldb_add_doc`. Solo atiende el chat de `CHAT_ID`. Propiedades del script: `TELEGRAM_TOKEN`, `CHAT_ID`, `EMAIL`, `PASSWORD`, `DOCS_FOLDER`. Al cambiar el código hay que pegarlo de nuevo en Apps Script.
- **Foto del plato** (Menú → Calorías → Añadir; `js/formularios-foto-plato.js` y Edge Function `supabase/functions/foto-plato`): la foto la mira Gemma 4 en Cloudflare Workers AI, plan gratuito (10.000 neuronas al día, unas 8 por foto; al pasarse da error hasta el día siguiente, no cobra). Secretos de Supabase `CF_ACCOUNT_ID` y `CF_AI_TOKEN`. No se guarda la foto.
- **App de Android** (`android-app/`, Capacitor): abre la web publicada (no lleva copia del panel, así que los cambios llegan solos) y añade el permiso de cámara (escanear productos), el dictado del móvil (`DictadoApp` en `js/interfaz.js`: el del navegador no funciona dentro de la app) y la ubicación en segundo plano con notificación fija, para grabar actividades con GPS con la pantalla apagada (`js/vistas/actividad.js` usa el complemento si está dentro de la app; si no, el GPS del navegador). La construye el robot «App de Android» (`.github/workflows/android.yml`) al cambiar `android-app/` o a mano, y la deja en https://github.com/RoWW4/life-dashboard/releases/download/android/panel.apk. La clave de firma se crea en la primera construcción y se guarda en Supabase (`app_signing`, solo la clave de servicio): si se pierde, el móvil no acepta la actualización y hay que desinstalar e instalar. Solo hay que reinstalar si cambia `android-app/`. En el móvil: ubicación «Mientras se usa la app» con ubicación precisa, avisos permitidos y batería «Sin restricciones».
- **Actividades con GPS** (Salud → Actividad): tabla `activity_track` (una fila por actividad, con la ruta simplificada); se unen con el entreno del reloj que coincida en la hora. Mapas: CyclOSM, OpenTopoMap, Esri y OpenStreetMap (sin clave; están en la CSP de `index.html`).
- **Compartir al panel** (Android, con el panel instalado): el panel sale en el menú «Compartir» para textos y enlaces (`share_target` de `manifest.webmanifest`). El service worker (`sw.js`) guarda lo compartido en la caché `ldb-share` y abre `?compartir=1`; `shareOpen()` (`js/formularios.js`) pregunta si es tarea, compra, enlace o gasto. Fotos y PDF no: los documentos van por el bot de Telegram. Tras cambiar `share_target`, quitar el panel de la pantalla de inicio y volver a instalarlo.
- **Sincronización sin pisar cambios:** la app guarda en el dispositivo la última versión de la nube que conoce; antes de subir mira si la nube cambió y, si cambió, junta los cambios de los dos lados (`merge3` en `js/nube.js`). Al guardar usa `ldb_save`, que solo acepta el cambio si nadie ha guardado entre medias; si alguien lo hizo, la app vuelve a leer y juntar (10/11/2026).
- **Sincronización ligera y al momento (01/12/2026):** antes de bajar el panel entero, la app mira solo su versión (`_ts`); si es la que ya conoce, no baja nada. Cada guardado apunta su versión en `ldb_ping` (una fila diminuta, por un trigger en `ldb_state`), y la app la escucha con Supabase Realtime: si otro dispositivo guarda, trae los cambios sola (espera si hay una ventana abierta o se está escribiendo). Si el aviso falla, se traen al volver a la app, como antes.
- Login con un único usuario y altas nuevas desactivadas.
- **Programador (pg_cron):** tareas que llaman a la API de GitHub para lanzar los workflows, con un token de GitHub guardado en Vault (`github_dispatch_token`, uno solo para todos los robots; no tiene fecha de caducidad, comprobado el 21/11/2026). Si GitHub lo rechazara, el vigilante avisa («¿token de GitHub caducado?»): se crea uno nuevo en GitHub (Settings → Developer settings → Personal access tokens, solo este repositorio, permiso Actions: lectura y escritura) y se cambia en Supabase → Project Settings → Vault con el mismo nombre. Se crearon a mano en Supabase (no están en `schema.sql`):
  - `sync-wallet`: `17 5,9,13,17,21 * * *` (UTC), unas 06:17, 10:17, 14:17, 18:17 y 22:17 en invierno. **Desactivada desde el 04/11/2026.** Para volver a activarla: `select cron.alter_job(1, active := true);`.
  - `task-reminders`: `7,22,37,52 * * * *`.
  - `bank-sync`: `0 6,12,17,21 * * *` (UTC), unas 07:00, 13:00, 18:00 y 22:00 en invierno (horas desde el 26/11/2026).
  - `savings-sync`: `13 6 * * *` (UTC), unas 07:13 en invierno.
  - `vigilante`: `41 * * * *` (ver «Vigilancia y registro de errores»).
  - `latido-otro-proyecto`: `26 * * * *`: llama a otro proyecto de Supabase para que no se pause por inactividad (dirección y clave pública en Vault).

### Vigilancia y registro de errores (desde el 10/11/2026)
- **Registro común** (`ops_log`, 30 días): cada robot apunta lo que hace y sus errores con hora, nivel (INFO, WARNING, ERROR, CRITICAL), pieza, función y archivo:línea, ejecución de GitHub (`run_id` y enlace) y detalle **ya limpio** de tokens, identificadores de cuenta, IBAN, importes y correos (`scripts/log.mjs`). Para mirarlo: `select ts, level, source, event, detail, run_url from ops_log order by ts desc limit 50;`
- **Latido** (`job_health`): cada robot apunta cuándo empezó, cuándo acabó bien y su último error (`ldb_job` desde GitHub, `ldb_job_user` desde los Apps Script).
- **Vigilante** (`ldb_watchdog`, pg_cron «vigilante» cada hora): comprueba avisos (cada 15 min), banco (12 h), Salud (3 h) y bot de documentos (2 h), y el espacio de la base de datos (avisa al pasar de 350 de los 500 MB del plan gratis, con lo que más ocupa; desde el 21/11/2026). También borra el registro de ejecuciones de pg_cron de más de 7 días. Si algo falla, abre un incidente en `ops_alerts` y avisa **una vez** por Telegram; cuando se arregla, avisa otra vez. Los avisos salen directos de Supabase, con los secretos de Vault `telegram_bot_token` y `telegram_chat_id`; sin ellos, los incidentes se ven igual en el panel.
- **En el panel:** los incidentes salen en «Lo próximo» de Mi día, y el detalle en **Ajustes → Estado de los robots**, junto con los errores de la app en ese dispositivo (los últimos 50, se pueden copiar).
- SQL: `supabase/observabilidad.sql` (tablas y funciones) y `supabase/cron.sql` (todas las tareas programadas, sin el token).
- Pruebas: `tests/*.test.mjs` (`node --test tests/`), sin conexión; las pasa `scripts/comprobar.mjs` antes de cada subida. Incluyen la sincronización con dos dispositivos.

### Seguridad (10/11/2026)
- **Cerrar sesión** sube antes lo pendiente y borra la copia del panel de ese dispositivo (todo lo que empieza por `ldb-`). Si no se puede subir, no cierra la sesión ni borra nada.
- **CSP** en `index.html`: la página solo carga código y se conecta a los servicios que usa (Supabase, Open-Meteo, festivos, Google Health, cdnjs y jsdelivr). Si se añade un servicio nuevo, hay que añadirlo ahí; lo que se bloquee queda en Ajustes → Estado de los robots.
- **Apps Script**: guardan su sesión en la propiedad `REFRESH_PANEL` y la renuevan sin usar la contraseña; solo si falla vuelven a entrar con `EMAIL` y `PASSWORD`.
- Las funciones de los robots y del vigilante solo trabajan con la cuenta dueña (`ldb_owner()`); las altas nuevas están desactivadas en Supabase.

### GitHub (la app y los robots)
- La app se publica con GitHub Pages desde la rama `main`. El repositorio es público: en el código no hay datos ni secretos, solo la clave pública de Supabase (`config.js`).
- Workflows (`.github/workflows/`):
  - **Sincronizar banco (Wallet)** (`wallet-sync.yml`): lee de la API de Wallet los movimientos que Wallet ya ha traído del banco y los deja en `bank_tx`/`bank_pending`. Avisa por Telegram de los nuevos.
  - **Avisos de tareas (Telegram)** (`task-reminders.yml`): manda estos avisos:
    - de las tareas, 1 día antes (las que no tienen hora, como si fueran a las 9:00; no si se añadieron cuando ya faltaba menos de 1 día);
    - un resumen a las 7:00;
    - de Salud, 3 días antes;
    - de la batería del reloj, al llegar al 25 % (una vez por descarga, de 8:00 a 23:00);
    - de los documentos que caducan: 30 días antes (60 los de la carpeta Personal), 7 días antes, el mismo día y una vez por semana durante un mes si sigue caducado.
  - **Conectar banco** y **Sincronizar banco** (`bank-link.yml`, `bank-sync.yml`): la conexión directa con el banco por Enable Banking. Estuvo en pausa del 27/10 al 04/11/2026 porque el banco cortaba el permiso a las pocas horas; ahora vuelve a ser la vía principal (4 veces al día, lanzada por Supabase: tarea `bank-sync` de pg_cron, ver `supabase/cron.sql`). Si el permiso caduca: lanzar «Conectar banco» con el código vacío, entrar en el banco con el enlace que da y volver a lanzarlo pegando el código que muestra el panel; esa segunda vez ya trae también los movimientos (o el saldo del ahorro) en el momento, sin lanzar «Sincronizar banco» aparte (desde el 21/11/2026). El banco solo deja 4 consultas al día (comprobado el 26/11/2026: la 5.ª da `429 ASPSP_RATE_LIMIT_EXCEEDED`); lanzarla a mano o reconectar también cuenta. Sus fallos no mandan correo de GitHub (`SIN_CORREO` en `bank-sync.yml`, decidido el 26/11/2026): avisa el vigilante por Telegram. Para pausarla otra vez: `select cron.alter_job((select jobid from cron.job where jobname = 'bank-sync'), active := false);`.
  - **Sincronizar ahorro** (`savings-sync.yml`): saldo del día y movimientos de los últimos 10 días (90 la primera vez) de las cuentas de ahorro (Trade Republic y Bankinter, una tras otra), una vez al día (tarea `savings-sync` de pg_cron). Trade Republic solo da la cuenta de efectivo y un permiso de 90 días como máximo: el vigilante avisa 7 días antes («⏳ caduca el permiso») y Inicio desde 14. Para renovarlo, «Conectar banco» con la conexión `trade-republic` y el código vacío, igual que con Openbank. «Conectar banco» pide ahora la **conexión** (`openbank`, `trade-republic`, `bankinter` o `lista`) en vez del nombre del banco.
- Secretos (Settings → Secrets and variables → Actions):

  | Nombre | Para qué |
  |---|---|
  | `SUPABASE_URL`, `SUPABASE_SERVICE_KEY` | escribir en Supabase desde los robots (la service key no se comparte nunca) |
  | `LDB_USER_ID` | id del usuario del panel en Supabase |
  | `WALLET_TOKEN` | token de la API de Wallet (requiere Premium) |
  | `TELEGRAM_TOKEN`, `TELEGRAM_CHAT_ID` | bot y chat de los avisos |
  | `EB_APP_ID`, `EB_PRIVATE_KEY`, `APP_URL` | solo para Enable Banking |

### Instalarla como app
- **Android (Chrome):** abrir la web de la app y pulsar ⋮ → **Añadir a pantalla de inicio**.
- **iPhone (Safari):** Compartir → **Añadir a pantalla de inicio**.
- **Ordenador (Chrome/Edge):** pulsar el icono de instalar de la barra de direcciones.

---

## Cómo entra el banco en el panel
- Wallet se conecta con el banco por su cuenta y la sincronización copia sus movimientos a Supabase. Al abrir la app, se recogen y se **clasifican** por palabras clave y por las reglas que se crean al cambiar una categoría.
- **No cuenta dos veces:** si un movimiento coincide con algo ya apuntado (mismo importe y fecha cercana), se enlaza en vez de duplicarse. También se avisa de un posible duplicado.
- **Facturas:** cada pago se marca como pagado solo cuando llega su cargo del banco. Los pagos «Variables» (varios cargos al mes sin día fijo) juntan todos los cargos que llevan sus palabras.
- **No cuentan como gasto:**
  - la categoría **Traspasos** (dinero entre cuentas propias);
  - los gastos marcados **extraordinarios**;
  - los marcados **encargo** (compras para otra persona que paga en mano).
- **«Actualizar banco»** (botón de flechas en el saldo de la cuenta): llama a `bank_sync_now()` en Supabase, que guarda la IP y el navegador de quien pulsa en `bank_psu` (sin acceso desde la app) y lanza «Sincronizar banco» con `delante`. La sincronización los manda a Enable Banking como `Psu-Ip-Address`/`Psu-User-Agent`, así el banco no la cuenta entre las 4 automáticas (PSD2). La IP nunca pasa por GitHub. Como mucho una vez cada 3 minutos (29/11/2026). Desde el 22/12/2026 también se pide solo al entrar en Finanzas → Movimientos (`bankAuto` en `js/acciones.js`).
- **Plan B** si el banco falla: importar el archivo `.xls` o el PDF de movimientos de la cuenta desde **Ajustes → Banco** (el PDF se lee con pdf.js, que se descarga de cdnjs al usarlo). Pasa por el mismo sistema anti-duplicados.

## Actualizar la app en el móvil
`index.html` carga cada archivo con `?v=N` y `sw.js` guarda una caché `ldb-shell-vN`. En cada cambio de CSS o JS se suben los dos números para que el móvil coja la versión nueva; lo hace solo `scripts/subir.mjs`.

## Límites y cosas a saber
- **Supabase gratis** pausa los proyectos que pasan 7 días sin actividad. Las tareas programadas lo mantienen activo. Si alguna vez se pausa: supabase.com → *Restore*.
- **Wallet** a veces deja de traer movimientos hasta que se reconecta el banco en su app. Seguimiento en `PENDIENTES.md`.
- Si se edita a la vez en el móvil y en el ordenador, gana el último cambio guardado.
- Protección: si un dispositivo intenta subir muchos menos datos que los de la nube (menos de la mitad), no se suben sin confirmar. Al iniciar sesión siempre manda la nube.

## Piezas quitadas que se pueden recuperar
- **Tres cifras de Mi día** (quitadas en v192, commit `eb27cc0`): tres tarjetas bajo el saludo, montadas encima del borde de la cabecera. «Tareas hoy» (pendientes con fecha de hoy o antes, en rojo las atrasadas), «Por pagar» (facturas de los próximos 7 días y su total, en rojo las vencidas) y «Gasto del mes» (porcentaje del tope con un anillo pequeño, o lo gastado si no hay tope). Cada una llevaba a su sección. Para volver a ponerlas: `git revert eb27cc0` (o copiar `js/vistas/dia.js` y `styles.css` del commit anterior, `bf8c947`, en la parte de `.hst`/`.hs` y el `padding` de `.hero`).

- **Deslizar en el móvil** (quitado en v292, buscar con `git log --grep="Quitado deslizar"`): deslizar una tarea a la derecha la marcaba hecha y a la izquierda la pasaba a mañana; deslizar el contenido cambiaba de sección. Estaba en `js/eventos.js` (con `tabs()` en `js/base.js` y los estilos `.swbg`/`.row.swiping`). Para recuperarlo: `git revert` de ese commit.

- **Recetario de serie de Menú** (quitado en v316 a petición: Menú tiene solo las recetas que se añaden): 82 recetas de cocina casera con ingredientes, cantidades para 2 y pasos, que proponía «¿Qué cocino hoy?», con filtros y la opción de ocultar las que no interesan. Estaba en `CK_REC` de `js/vistas/comidas.js`. Para recuperarlo: `git show eb70a01:js/vistas/comidas.js` (el array `CK_REC`) y la parte «Recetario» de `ckHome()` del mismo commit.

## Archivos
| Archivo | Para qué sirve |
|---|---|
| `index.html`, `styles.css`, `js/` | la app (repartida por temas; mapa en `CLAUDE.md`) |
| `icons.js` | iconos Lucide incrustados (no dependen de internet) |
| `config.js` | URL y clave pública de Supabase |
| `manifest.webmanifest`, `sw.js`, `icons/` | instalación como app y uso sin conexión |
| `supabase/schema.sql` | tablas y permisos de la base de datos |
| `scripts/wallet-sync.mjs` | sincronización con Wallet |
| `scripts/task-reminders.mjs` | avisos por Telegram |
| `scripts/kia-km.py`, `supabase/coche-km.sql` | coche desde Kia Connect (km, estado y viajes) |
| `scripts/telegram-documentos.gs` | bot de documentos (se pega en Google Apps Script, no corre en GitHub) |
| `scripts/google-health.gs`, `scripts/google-health-appsscript.json` | datos de Google Health para Salud (se pegan en Google Apps Script) |
| `scripts/subir.mjs` | subir una versión en un paso (trae lo nuevo, sube la versión, comprueba, commit y push) |
| `scripts/comprobar.mjs` | comprobación obligatoria antes de subir (la lanza `subir.mjs`) |
| `scripts/bank-link.mjs`, `scripts/bank-sync.mjs`, `scripts/savings-sync.mjs`, `scripts/eb.mjs` | Enable Banking. `eb.mjs` también lo usan los demás scripts para hablar con Supabase |
| `.github/workflows/*.yml` | los robots de arriba |
| `scripts/log.mjs` | registro común y latido de los robots (ver «Vigilancia y registro de errores») |
| `scripts/telegram.mjs` | envío por Telegram de los robots (troceo, reintentos y message_id) |
| `js/salud-calculo.js` | previsión de Salud, compartida por la app y el robot de avisos |
| `supabase/observabilidad.sql`, `supabase/cron.sql` | registro, vigilante y tareas programadas de Supabase |
| `tests/` | pruebas sin conexión (robots y sincronización con dos dispositivos) |
| `CLAUDE.md`, `PENDIENTES.md` | cómo trabaja Claude y qué queda por hacer (lo hecho: `git log`) |
| `HISTORIAL.md`, `HISTORIAL-antiguo.md` | historial antiguo, hasta el 01/11/2026 (ya no se actualiza) |
| `DATOS.md` | cómo cambiar los datos del panel en Supabase (formato de cada lista) |
