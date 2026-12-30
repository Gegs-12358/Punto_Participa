# Punto Participa — Registro de cambios

Plataforma web del Punto Estudiantil (Duoc UC, Sede Alameda) para gestionar actividades, inscripciones y asistencia.
Stack: Django 6.1 · PostgreSQL · Gunicorn · WhiteNoise · Docker.

> Ubicación sugerida: `docs/CAMBIOS.md`. La guía de instalación y uso de Docker está en `LEEME.md`.

**Marcas de estado usadas en este documento**

| Marca | Significado |
|---|---|
| `[CONFIRMADO]` | Aplicado y verificado funcionando |
| `[ENTREGADO – CONFIRMAR]` | El código se entregó, pero no hay confirmación de que se aplicó o se probó |
| `[PENDIENTE]` | Todavía no hecho |

---

## 0. Resumen ejecutivo

**Estado actual: listo para piloto interno. No está listo para producción abierta** (ver sección 11).

> **Actualización 12/11/2026.** Después de la reunión con el Punto Estudiantil se agregaron los catálogos
> de lugares, escuelas y carreras, el respaldo automático (historia 008), la unificación visual, las
> exportaciones nuevas, la pantalla Alumnos, el escáner con turnos y contador en vivo y las
> actividades con invitación, la cancelación de inscripciones, la lista de espera, la carga masiva de usuarios y la retención de datos con anonimización y los gráficos más claros. La suite tiene 736 pruebas. El detalle está en la **sección 18**. Lo que sigue más abajo describe el estado a la
> fecha de cada sección.

Funciona hoy: login con roles, dashboard, reportes con filtros y exportación, CRUD de actividades, inscripción pública a talleres, escáner de asistencia (RUT, QR, pasaporte), auditoría, gestión de usuarios, recuperación de contraseña y envío de invitaciones por correo. Todo corre en contenedores (Django + Gunicorn + PostgreSQL 16) con datos sintéticos de prueba (hasta hoy no se ha cargado ninguna nómina real de alumnos).

**Roles**

| Rol | Alcance |
|---|---|
| Administrador | Todo el sistema |
| Creador de Evento | Solo sus propias actividades y reportes |
| Encargado de Registrar | Solo el escáner de asistencia |

**Entregado en la última tanda pero sin confirmación de aplicación**

- Aviso de cambios sin guardar (`scripts.js`) — sección 7.3
- Sanitización de CSV/Excel — sección 7.5
- Envoltura IIFE de `dashboard.js` y `reportes.js` — sección 7.6
- `urls.py` corregido con favicon y `/media/` — sección 7.7
- `LOGGING` y flags de Gunicorn para ver errores — sección 9, problema 6
- `LEEME.md` actualizado

---

## 1. Cronología

| Fecha | Hito |
|---|---|
| 13/09/2026 | Frontend inicial y wireframes |
| 15/09/2026 | Proyecto Django base |
| 16/09/2026 | Recuperación de contraseña, carpeta `media` |
| 17/09/2026 | Middleware, templates de detalle, paginación |
| 19/09/2026 | Management commands, `permissions.py` |
| 23/09/2026 | Pruebas de performance |
| Previo a Docker | Refactor de permisos, 12 bugs corregidos, limpieza de código muerto, revisión de tests, incidente de datos sintéticos (sección 3) |
| 25/09/2026 | Dockerización y migración de datos (según los logs de Docker; el ZIP es del 27/09) |
| 27/09/2026 | ZIP "después del Docker" |
| 28/09/2026 | Ajustes posteriores a Docker (sección 7), refactor del formulario de actividad, suite de 228 tests y cobertura |

---

## 2. Fases iniciales (ZIPs)

### Fase 1 — Frontend inicial (13/09)
`puntopartida front.zip`: `index.html`, `css/styles.css`, `js/app.js` y 10 wireframes. Solo frontend estático, sin backend.

### Fase 2 — Proyecto Django base (15/09)
`punto_participa_project.zip`: proyecto `punto_participa`, app `gestion`, 19 migraciones.
Modelos: `Rol`, `UsuarioSistema`, `Alumno`, `Carrera`, `Jornada`, `Actividad`, `Inscripcion`, `Asistencia`, `NotificacionCorreo`, `LogAuditoria`.
Templates: `base`, `login`, `dashboard`, `actividad_list`, `escaneo`, `reportes`, `usuarios`. `tests.py` inicial.

### Fase 3 — Iteraciones intermedias (15–16/09)

| ZIP | Cambios |
|---|---|
| (2) | Migración 0020 (`filtro_aplicado`), `cambiar_contrasena.js` |
| (3) | Carpeta `punto_participa/` (settings, urls, wsgi, asgi), `manage.py`, `media/actividades/`, CSS consolidado en `styles.css` |
| (4) | Migración 0021 (`rol`), templates de recuperación de contraseña (`email_recuperacion`, `recuperar_contrasena`, `restablecer_contrasena`), `requirements.txt` |
| backup | Copia idéntica al ZIP (4) |
| (5) | Migración 0022 (unicidad de asistencia), `decorators.py`, `restablecer_contrasena.js` |

Impacto: flujo completo de recuperación de contraseña, permisos en decoradores e integridad de asistencias.

### Fase 4 — Refinamiento (17/09)

| ZIP | Cambios |
|---|---|
| (6) | `middleware.py` (`ForzarCambioContrasenaMiddleware`): obliga a cambiar la contraseña temporal |
| (7) | Templates `actividad_detalle`, `actividad_notificaciones`, `actividad_participantes`, `includes/paginacion`; `estructura.txt` |
| "antes de llenado de bbdd" | Copia idéntica al ZIP (7); punto de restauración antes de cargar datos |

### Fase 5 — Carga de datos (19/09)
ZIP (8): migración 0023 (`rut`), comando `seed_data`, `permissions.py`, `includes/orden_link.html`, `_nav_links.html`.

### Fase 6 — Performance (23/09)
`perf_seed.py` (seed masivo), resultados de carga (`dash_*.html`), archivos de cookies de las pruebas y un `.bak`. Resultados en la sección 3.4.

---

## 3. Sesión de refactor y correcciones (previa a Docker)

### 3.1 Refactor de permisos (Opción B)
- `gestion/permissions.py` (nuevo): centraliza `get_perfil()`, `tiene_rol()`, `puede_gestionar_actividad()` y las constantes de roles.
- `gestion/decorators.py`: reescrito para importar desde `permissions.py`, lo que eliminó el import circular con `views.py`. Suma soporte de `?next=` (volver a la página pedida tras el login) y protección anti-loop de redirecciones.
- `gestion/views.py`: sin funciones duplicadas, imports ordenados; `login_view()` respeta `next=` solo para rutas internas.
- `gestion/context_processors.py`: usa `get_perfil()` en vez de duplicar la lógica.
- Verificado con los 20 tests originales pasando en cada paso.

### 3.2 Bugs funcionales corregidos

| # | Bug | Corrección |
|---|---|---|
| 1 | `rut_limpio()` borraba las letras de los pasaportes (la regex solo conservaba dígitos y "K") | Conserva todas las letras |
| 2 | Columnas "Invit. OK" e "Invit. fallidas" vacías | Faltaba el `annotate()` en `lista_actividades()` |
| 3 | Botón "Eliminar" sin funcionalidad | Conectado a `eliminar_ajax` con confirmación y aviso |
| 4 | `ActividadAdmin` no recalculaba cupos | `save_model()` usa `recalcular_cupos()` |
| 5 | `_procesar_form_actividad()` solo manejaba errores de fecha vía AJAX; el navegador recibía HTML en vez de JSON | Maneja cualquier error de formulario |
| 6 | Horario roto en el correo de invitación | Un salto de línea dentro de un `{% if %}` dejaba `{{ ...|date:"H:i" }}` literal |

### 3.3 Bugs de CSS y diseño corregidos
1. `cambiar_contrasena.html` sin centrar (`.password-page` y `.password-card` sin CSS).
2. Modal de crear/editar actividad angosto (regla de ancho duplicada).
3. Columnas del formulario apiladas (faltaba `.form-2col` en la regla de grid).
4. Selector de carreras y jornadas sin contención: ahora con scroll interno.
5. Logos del login gigantes y apilados (`.brand-header` sin CSS), lo que también arregló recuperar y restablecer contraseña.
6. `actividad_form.html` con Bootstrap obsoleto: reescrito con las clases propias del sistema y el toggle de campos según tipo.

### 3.4 Datos sintéticos e incidente de rendimiento

**Incidente:** el dashboard quedaba cargando y aparecían errores de CSRF. Causa: una sesión con otra herramienta había generado 5.000 alumnos, 53.000 inscripciones y 100.000 asistencias **directamente en la base real** (unas 800 veces el volumen normal). Se limpió por el prefijo único `LOAD_ALAMEDA_` sin tocar datos legítimos.

**Lección:** ningún generador de datos de prueba debería poder correr contra la base real sin una confirmación explícita. `[PENDIENTE]` agregarlo a `perf_seed`.

**Mediciones** (con `perf_seed.py`, reversible):

| Escenario | Resultado |
|---|---|
| Línea base (66 alumnos) | ~0,12 s |
| 5.000 alumnos | ~0,4 s |
| 5.000 alumnos + 20 usuarios (runserver) | 0,27–2,65 s, sin errores |
| 5.000 alumnos + 50 usuarios (Waitress) | 0,69–4,11 s, 0% de errores |

La medición anterior de la otra herramienta (70% de errores) estaba contaminada por el volumen desproporcionado y por usar `runserver`.

> **Importante:** las mediciones se hicieron con **Waitress**. El contenedor usa **Gunicorn con 3 workers sync**. Esa combinación nunca se midió. `[PENDIENTE]` repetir la prueba contra el contenedor antes de producción.

### 3.5 Limpieza de código muerto
- Eliminados `eliminar_actividad()` (vista), su ruta y `actividad_confirm_delete.html`; el flujo AJAX ya cubría el caso.
- Eliminado el botón `#btnEnviarInvitaciones` sin funcionalidad.
- `scripts.js` cargado dos veces en algunos templates (causaba `SyntaxError` por variable ya declarada).
- Import sin usar en `admin.py`.

### 3.6 Mejoras funcionales
- Campo `cronograma` en el formulario de actividades (existía en el modelo pero no se editaba).
- Correo de invitación personalizado ("Hola Juan," en vez de "Estimada comunidad").
- Texto de ayuda de la inscripción pública: menciona que acepta RUT y pasaporte.

### 3.7 Revisión general
Revisados 21 templates, los archivos JavaScript, `settings.py`, `admin.py` y `requirements.txt` (Django 6.1 confirmado como versión estable real).

---

## 4. Tests

- **130 tests** iniciales: `tests.py` original más 5 archivos generados por otra herramienta (`tests_adicionales`, `tests_extremos`, `tests_integrales`, `tests_resistencia`, `tests_roles_completo`). Se revisaron a fondo: buena calidad, sin bugs, y cubren casos nuevos (concurrencia real con `ThreadPoolExecutor`, rollback transaccional, CSRF, límites de invitaciones, auto-bloqueo del administrador).
- **228 tests** actuales (+98): `tests_decorators_utils.py` (63) y `tests_views_criticas.py` (35).
- Modo test: `TESTING = 'test' in sys.argv` en `settings.py` para usar `StaticFilesStorage` en vez del storage con manifest.

| Archivo | Cobertura |
|---|---|
| context_processors.py | 100% |
| decorators.py | 98% |
| forms.py | 96% |
| middleware.py | 100% |
| models.py | 99% |
| permissions.py | 100% |
| urls.py | 100% |
| utils.py | 96% |
| views.py | 83% |
| **TOTAL** | **87%** |

Archivos: `.coveragerc`, `docs/coverage_report.txt`, `docs/htmlcov/`.

`[PENDIENTE]` volver a correr la suite completa tras los cambios de la sección 7 y agregar tests para `/favicon.ico`, `/media/`, el filtro de Escuela y `_sanitizar_celda`. Verificar además que el modo test sobrescriba `STORAGES["staticfiles"]` (Django 6.1 ignora `STATICFILES_STORAGE`).

---

## 5. Dockerización `[CONFIRMADO]`

### 5.1 Arquitectura

| Componente | Detalle |
|---|---|
| Imagen `web` | `python:3.12-slim`, dependencias del sistema (`build-essential`, `libpq-dev`, `gettext`), `pip install -r requirements.txt` |
| Servidor de aplicación | **Gunicorn**, 3 workers sync, `--timeout 60`, puerto 8000 (elegido por ser el estándar en Linux/Docker) |
| Base de datos | `postgres:16-alpine` con healthcheck (`pg_isready`) |
| Estáticos | WhiteNoise con `CompressedManifestStaticFilesStorage` |
| Volúmenes | `pgdata`, `static_volume`, `media_volume`, y el código montado en vivo (`.:/app`) |
| Puertos publicados | 8000 (web) y 5432 (Postgres, pensado para DBeaver o pgAdmin) |

Archivos: `Dockerfile`, `docker-compose.yml`, `entrypoint.sh`, `.dockerignore`.

`entrypoint.sh`: espera a Postgres, corre `migrate --noinput` y `collectstatic --noinput`, y arranca `gunicorn punto_participa.wsgi:application`. Corrige saltos de línea de Windows (`sed 's/\r$//'`) al construir la imagen.

**Variables de entorno (`.env`):** `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`, `SECRET_KEY`, `DEBUG`, `ALLOWED_HOSTS`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `SITE_URL`, `MAX_INVITACIONES_POR_ENVIO`.

`settings.py` lee `DEBUG` y `ALLOWED_HOSTS` con `config()` (antes estaban fijos como `DEBUG = True` y `ALLOWED_HOSTS = []`).

### 5.2 `requirements.txt` sincronizado
Se regeneró con `pip freeze` desde el venv y el `Dockerfile` ahora instala todo desde ese archivo (sin la línea aparte de `gunicorn` y `psycopg2-binary`).

`asgiref 3.12.1` · `certifi 2026.7.22` · `charset-normalizer 3.5.1` · `Django 6.1` · `django-ratelimit 4.1.0` · `et_xmlfile 2.0.0` · `gunicorn 26.2.0` · `idna 3.20` · `openpyxl 3.1.5` · `pillow 12.3.0` · `psycopg2-binary 2.9.12` · `python-decouple 3.8` · `requests 2.34.2` · `sqlparse 0.6.0` · `tzdata 2026.3` · `urllib3 2.8.0` · `waitress 3.0.2` · `whitenoise 6.12.0`

### 5.3 Migración de datos (PostgreSQL local → contenedor)
- Base: `punto_participa_db`, usuario `punto_user`. Postgres local **17.0** contra **16** del contenedor.
- `pg_dump -F c` falló al restaurar (`unsupported version (1.16)`). Se usó **formato SQL plano** (`-F p`) y `psql`.
- Los `ERROR: already exists` y `duplicate key` en tablas de Django son esperados (las migraciones ya las habían creado).
- Dos tablas de relación quedaron en cero por el orden del dump (`gestion_actividad_carreras` y `gestion_actividad_jornadas`, con foreign keys hacia tablas aún vacías). Se extrajeron sus bloques `COPY` a `fix_relaciones.sql` y se cargaron al final: 182 y 36 filas.
- Verificado: 11 usuarios cargados, login real funcionando, carreras (13) y jornadas (2) presentes.
- El procedimiento completo está en `LEEME.md`.

---

## 6. Detalle de la sesión de Docker: decisiones y correcciones

- Placeholder `nombre_proyecto` en `entrypoint.sh` reemplazado por `punto_participa` (Gunicorn no arrancaba).
- Se detectó que `settings.py` tenía las líneas de producción dentro de un bloque `"""..."""`. Las líneas `DEBUG` y `ALLOWED_HOSTS` quedaron activas fuera del bloque; el resto sigue como texto muerto (ver sección 11).
- WhiteNoise agregado en `MIDDLEWARE` (después de `SecurityMiddleware`) para servir los estáticos con `DEBUG=False`.

---

## 7. Ajustes posteriores a Docker

### 7.1 Reportes: filtro por Escuela `[CONFIRMADO]`
- Filtros en el orden pedido: Actividad · Escuela · Carrera · Jornada · Desde · Hasta. Botones Filtrar y Limpiar como íconos SVG (sin librerías externas) y distribuidos en una fila con `flex-wrap`.
- `_aplicar_filtros_reporte()` recibe `escuela`. Para actividades filtra por `carreras__escuela` (relación real); para asistencias filtra los alumnos cuya `carrera` (texto libre) pertenece a esa escuela. Las exportaciones Excel y CSV heredan el filtro porque usan el mismo helper.
- Contexto nuevo: `escuelas_opciones` y `escuela_seleccionada`.
- Los `<select>` llevan `autocomplete="off"` para que el navegador no restaure valores viejos.
- **Bug encontrado:** dentro de `reportes()`, un `for` reutilizaba el nombre `escuela` y pisaba el filtro, por lo que el select mostraba siempre la última escuela procesada. Renombrado a `escuela_item`.

### 7.2 Títulos de gráficos más explícitos `[CONFIRMADO]`
Dashboard: "Top 5 actividades con más asistentes", "Asistentes por carrera (top 6)", "Asistentes por escuela (top 6)", "Actividades programadas, en curso y finalizadas", "Inscritos vs. asistentes (top 10 actividades)".
Reportes: los gráficos por carrera y por jornada se distinguen entre pestañas con "(agregado)" y "(cruzado con escuela)" / "(detalle por actividad)".

### 7.3 Aviso de cambios sin guardar `[ENTREGADO – CONFIRMAR]`
`scripts.js`: `beforeunload` cuando el formulario de actividad (`#formActividad`) tiene cambios. La marca se limpia al guardar con éxito, al cargar otro formulario y al cerrar el modal.

### 7.4 Aviso de pérdida de conexión `[CONFIRMADO]`
Toast dedicado `#toast-conexion` (en `base.html`) con la clase `.toast-conexion`, para no pisarse con los mensajes normales. Se activa con los eventos `offline` y `online`, y también si la página carga sin conexión. Probado con DevTools en modo Offline.

### 7.5 Seguridad
- `sensitive_post_parameters` en `login_view`, `cambiar_contrasena`, `restablecer_contrasena` y `guardar_usuario`: oculta contraseñas en los reportes de error de Django `[CONFIRMADO]`.
- Sanitización de inyección de fórmulas en exportaciones (`_sanitizar_celda()`, aplicada en `_exportar_excel` y `_exportar_csv`): antepone un apóstrofe a textos que empiezan con `=`, `+`, `-`, `@` `[ENTREGADO – CONFIRMAR]`.
- Revisión de SQL crudo: sin `raw()`, `extra()` ni `cursor.execute()` en `views.py`, `models.py`, `forms.py`, `admin.py` y `utils.py`. Todo usa el ORM `[CONFIRMADO]`.
- Revisión de logs: no se encontraron contraseñas ni tokens en `logger` ni en `registrar_log()`.

### 7.6 JavaScript
`dashboard.js` y `reportes.js` declaraban las mismas constantes globales (`COLORES_FALLBACK`, `formatoNumero`). Envueltos en IIFE para que no choquen si algún día se cargan juntos `[ENTREGADO – CONFIRMAR]`.

### 7.7 Estáticos, media y favicon
- **Chart.js vendorizado** en `gestion/static/gestion/js/vendor/chart.umd.js` y cargado con `{% static %}` en `dashboard.html` y `reportes.html`. Ya no hay dependencia de jsDelivr `[CONFIRMADO]`. Versión: anotar con `Get-Content ... -TotalCount 3`, porque se actualiza a mano.
- **`STORAGES`** en `settings.py` con `CompressedManifestStaticFilesStorage`. Django 6.1 ignora `STATICFILES_STORAGE`, por lo que el manifest nunca había estado activo. Ahora los estáticos salen con hash y comprimidos `[CONFIRMADO]`.
- Se quitó el comentario `sourceMappingURL` de `chart.umd.js` porque apuntaba a un `.map` inexistente y hacía fallar `collectstatic`.
- **`/media/`**: con `DEBUG=False` nadie servía las imágenes de actividades (404). Se agregó una ruta con `django.views.static.serve` `[CONFIRMADO]`. Es aceptable para el piloto; para producción debería servirla Nginx.
- **`/favicon.ico`**: redirección temporal (302) al logo `[ENTREGADO – CONFIRMAR]`. Regla al editar `urls.py`: definir `favicon` **antes** de usarla y no importar dos cosas llamadas `static` (se usa el alias `static_url`).

### 7.8 Refactor del formulario de actividades (28/09, según el registro del proyecto)
1. Fecha y hora separadas: `fecha_inicio_fecha`, `fecha_inicio_hora`, `fecha_fin_fecha`, `fecha_fin_hora` (se combinan en `clean()` y `save()` con `timezone.make_aware()`; corrige el error `can't compare offset-naive and offset-aware datetimes`). Archivos: `forms.py`, `actividad_form.html`, `actividad_form_partial.html`, `scripts.js` (`combinarFechaHora()`), `styles.css` (sección 42, `.form-row-4`).
2. Label flotante en formularios (login, inscripción, escáner, cambiar y restablecer contraseña, usuarios, auditoría y actividad).
3. Select de tipo con "— Selecciona un tipo —".
4. Asterisco de obligatorio junto al label (sección 43 de `styles.css`).
5. Banner "Los campos marcados con * son obligatorios."

### 7.9 Correcciones de conteos, auditoría y limpieza de la suite `[CONFIRMADO]`

La suite pasó de 258 a **323 pruebas, todas en OK, con 92 % de cobertura** (`views.py` 88 %, `utils.py` 97 %, `models.py` 99 %, `forms.py` 97 %). Las pruebas se corren dentro de Docker, porque la base no se publica hacia Windows. Con `--parallel` tardan cerca de 72 s, frente a unos 290 s en serie.

| Commit | Cambio |
|---|---|
| `3b894de` | Admin de Django: exige RUT, RUN provisorio o pasaporte, lo guarda normalizado y rechaza duplicados (sin módulo 11, igual que la vista). 6 pruebas nuevas. |
| `258511b` | Inscripción a taller: `registrar_log` salió del bloque `atomic`, así que una falla de la auditoría ya no deshace una inscripción válida. |
| `8f9f856` | `registrar_log` recorta `modulo`, `accion`, `objeto_tipo` y `objeto_nombre` a su largo de columna y convierte la IP vacía en nula. 3 pruebas nuevas. |
| `edd4e30` | KPI de inscritos: helper `_filtrar_inscripciones`. Dashboard y reportes ya no exigen asistencia para contar inscritos y respetan carrera, jornada y escuela. Se corrigieron el conteo por actividad y la tasa de asistencia. 7 pruebas nuevas. |
| `ee0c182` | Exportaciones: la columna "Inscritos" usa el conteo correcto y los CSV usan `;` como separador para abrirse en columnas en el Excel chileno. 3 pruebas nuevas. |
| `5b75805` | Pruebas de `tests.py` agrupadas con `subTest`. |
| `357758e` | Clase base: `seleccionar_actividad` en `BaseSistemaTestCase`. En total, 7 pruebas menos por consolidación, sin bajar la cobertura. |
| `9dd647c` | Se silencian los logs simulados de la suite (`logging.disable` en `setUpModule`/`tearDownModule`) y los `print()` de las migraciones 0014 y 0016 pasan a `logger.debug` con retorno anticipado si no hay carreras. Salida sin tracebacks ni warnings. |
| `4171bc4` | `.gitignore` ampliado (`.env`, `venv/`, `staticfiles/`, `*.bak`), `logger` y comentario duplicados eliminados en `views.py`. |
| `4210cd0` | Se renombra `test_formulario_rechaza_archivo_que_no_es_imagen` y se reescribe la prueba de inscripción para que verifique primero que la inscripción se hizo y luego que no hay correos. |
| `13c7490` | 8 pruebas nuevas de `clean_imagen` (tamaño, contenido falso, formato no permitido, GIF, limpieza de EXIF y respaldo ante fallo). `forms.py` sube de 75 % a 96 %. |
| `2f74b8e` | 5 pruebas nuevas de `ActividadForm`: fecha de término igual o anterior al inicio, y taller con cupo 0 o sin cupo. |
| `20132e7` | Prueba de fecha de inicio en el pasado. `forms.py` queda en 97 %. |
| `6995dbb` | Página pública `/privacidad/` con la Política de Privacidad (borrador con puntos `[POR CONFIRMAR]`), enlazada desde la inscripción. |
| `ea3eb2a` | La inscripción pública exige aceptar la política. Se valida en el servidor antes de buscar al alumno (sin la casilla tampoco se revela si un documento existe) y la aceptación, con la versión `v2026-1`, queda en la auditoría. 6 pruebas nuevas y 11 existentes actualizadas. |
| `08a45f1` | Límite de intentos en la inscripción pública: 15 documentos inexistentes por IP cada 15 minutos, contado sobre el caché de Django. No cuentan las inscripciones válidas, las repetidas ni los envíos sin la casilla. 4 pruebas nuevas. |

También se actualizó el README (299 pruebas, ejecución en paralelo, CSV con `;` y nota sobre el conteo de inscritos).

**Hallazgos**

- El KPI de reportes subcontaba incluso sin filtros, y el desglose por tipo ignoraba la Escuela. El dashboard estaba bien sin filtros.
- Los tracebacks que aparecían al correr las pruebas no eran fallos: venían de errores inyectados a propósito con `mock.patch` y registrados con `logger.exception`.

**Pendiente al habilitar cancelación y lista de espera** `[PENDIENTE]`

Hoy las 131 inscripciones están `CONFIRMADA`, por eso el conteo no filtra por estado. Cuando esas funciones existan hay que revisar que los conteos cuenten solo `CONFIRMADA` y definir si cancelar una inscripción devuelve el cupo.

---

### 7.10 Importador de alumnos con sincronización y bloqueo de ausentes `[CONFIRMADO]`

Commit `ffce13a`. Comando `importar_alumnos` (`gestion/management/commands/`) y módulo
`gestion/importador_alumnos.py`, separado del comando para reutilizarlo en una vista web.

**Archivo:** `.xlsx` o `.csv` (separador `;`, `,` o tabulación; UTF-8 o Latin-1), máximo
5 MB y 5.000 filas. Se valida el contenido, no solo la extensión. Columnas: `rut`,
`tipo_documento` (opcional), `nombres`, `apellidos`, `correo`, `carrera`, `jornada`.
El formato es una propuesta: Duoc UC aún no entrega un archivo real (ver pendientes).

**Reglas de sincronización:**

- La clave es el documento normalizado (`normalizar_documento`).
- Si existe, se compara campo por campo y se actualiza solo lo que cambió.
- Si no existe, se crea.
- Si está activo en la base y no viene en el archivo, se **bloquea** (`Alumno.activo = False`).
  Nunca se borra: se conservan sus inscripciones y asistencias.
- Si un bloqueado vuelve a venir en el archivo, se reactiva.
- Una fila con error no bloquea al alumno (su documento sí viene en el archivo).

**Efecto del bloqueo:** el alumno deja de encontrarse en la inscripción pública y el escáner
(`buscar_alumno_por_documento`) y de recibir invitaciones y su vista previa. Las
actividades pasadas conservan su historial y los reportes no cambian. En el admin se
agregó la columna y el filtro `activo`, y se quitó el permiso de borrar alumnos.

**Resguardos:** `--simular` no guarda nada; si se fuera a bloquear a más del 20 % de los
activos el comando se detiene salvo `--confirmar-bloqueo-masivo`; la escritura es atómica;
cada importación real queda en la auditoría.

**Validación por fila:** documento según su tipo (no solo módulo 11), correo, largos, y
carrera y jornada contra las tablas `Carrera` y `Jornada` (no se crean carreras nuevas).

**Vista web (commit `dbcc968`):** `/alumnos/importar/`, solo Administrador (`gestion/views_importar.py` y plantilla `alumnos_importar.html`). Flujo en dos pasos: vista previa (no guarda nada; las filas validadas quedan en la sesión y el archivo no se guarda en disco) y confirmación (se vuelve a analizar contra la base y se aplica; si se bloquea a más del 20 % de los activos exige marcar una casilla). Muestra el resumen, los errores por fila, el `antes → después` de cada cambio y los alumnos que se bloquean (primeros 50). Registra la importación en la auditoría. Para `.xlsx` se limita además el tamaño descomprimido (50 MB). Enlace «▤ Importar» en el menú del Administrador (commit `5f21d29`). Probado a mano con alta, cambio, bloqueo y reactivación.

**Pruebas:** `tests_importador.py` (33), `tests_alumnos_bloqueados.py` (18, commit `4a694ee`) y `tests_importar_web.py` (15, con 2 del menú): un bloqueado no puede inscribirse, no se reconoce en el escáner (primera y segunda etapa) y no recibe invitaciones ni queda en las notificaciones, y la vista previa lo ignora. Total de la suite: 389, todas en OK.

**Pendiente:** decidir el mensaje que ve el bloqueado y si
su inscripción futura sigue ocupando cupo; confirmar con Duoc UC la autorización de la carga
y el formato real del archivo; respaldo de la base antes de cada importación real.

## 8. Incidente del dashboard con error 500 (28/09) `[CONFIRMADO]`

Causa: `dashboard.html` tenía **3 tags de Django partidos en dos líneas** (`{%` en una línea y `endif %}` en otra), en las tasas de masivas y talleres y en los cupos de la tabla, además de comparaciones sin espacios (`rango_actual=='hoy'`). Un tag de Django no puede partirse entre líneas, así que quedaba un `{% if %}` sin cerrar (`TemplateSyntaxError`).

Se sospecha que el causante es el formateador automático del editor. Es el mismo tipo de error del bug 6 de la sección 3.2. Se entregó el `dashboard.html` corregido.

Aclaración de URL: el dashboard vive en `http://localhost:8000/`, no en `/dashboard/`.

---

## 9. Problemas conocidos y cómo se resolvieron

| # | Problema | Solución |
|---|---|---|
| 1 | Un `$` en la `SECRET_KEY` del `.env` hace que Docker Compose lo tome como variable y la trunque (aviso `The "zy6" variable is not set`) | Escribir cada `$` como `$$` en el `.env`. Solo aplica a Docker Compose |
| 2 | El formateador del editor parte tags de Django y quita espacios de los `==` | Desactivar "Format on Save" para HTML o usar el modo "Django HTML" |
| 3 | `STATICFILES_STORAGE` no hace nada en Django 5.1 en adelante | Usar el diccionario `STORAGES` |
| 4 | `collectstatic` falla si un `.js` referencia un `.map` que no existe | Quitar el comentario `sourceMappingURL` del archivo vendorizado |
| 5 | Un `for` pisa una variable de la vista con el mismo nombre (`escuela`) | Nombres distintos para variables de bucle |
| 6 | Con `DEBUG=False` no se ven ni los requests de Gunicorn ni los tracebacks de un 500 en `docker compose logs`. `[PENDIENTE]` aplicar | Agregar `LOGGING` (handler de consola para `django.request`) en `settings.py` y `--access-logfile - --error-logfile -` en `entrypoint.sh` |
| 7 | Con `DEBUG=False` nadie sirve `/media/` | Ruta con `serve` en `urls.py` (Nginx en producción) |
| 8 | `pg_restore` no lee dumps de un Postgres más nuevo | Formato SQL plano con `psql` |
| 9 | El navegador restaura el valor previo de un `<select>` e ignora el `selected` del servidor | `autocomplete="off"` |
| 10 | El contenedor `web` a veces falla al arrancar con `the database system is starting up` (aparece en los logs de reinicios) y se recupera solo. El chequeo del `entrypoint.sh` solo verifica que el puerto esté abierto, no que Postgres acepte conexiones | `[PENDIENTE]` reemplazar por un reintento de `migrate` o una conexión real |
| 11 | `docker compose restart` **no relee el `.env`** | Usar `docker compose up -d --force-recreate` o `down` y `up` |

---

## 10. Seguridad y privacidad

### 10.1 Análisis de una lista externa de recomendaciones
- **Token de recuperación ligado al usuario, con vencimiento y de un solo uso:** ya resuelto. `PasswordResetTokenGenerator` de Django ata el token al usuario, expira y se invalida al cambiar la contraseña.
- Aviso de cambios sin guardar y detección de desconexión: implementados (7.3 y 7.4).
- Drag & drop de imágenes, limpieza de EXIF y auditoría de logs: ver backlog y 7.5.

### 10.2 Riesgos por tipo de archivo (para el importador)
Imágenes: extensión o tipo MIME falsos, "decompression bomb", archivos políglotas, EXIF malicioso. Excel y CSV: inyección de fórmulas, `.xlsx` como zip bomb, archivos con millones de filas. Mitigaciones: validar el contenido real y no la extensión, limitar el tamaño, procesar por streaming, sanitizar fórmulas y **no guardar los archivos importados en `media/`** (esa carpeta se sirve sin login).

### 10.3 Inventario de terceros

| Tercero | Datos que recibe | Finalidad | Observación |
|---|---|---|---|
| Google (Gmail SMTP) | Correo y nombre del alumno, datos de la actividad; usuario, correo y enlace de recuperación de los funcionarios | Invitaciones y recuperación de contraseña | El remitente es una cuenta Gmail **personal**, sin contrato de tratamiento de datos. Migrar a una cuenta institucional |
| jsDelivr | — | Ya no se usa (Chart.js local) | Eliminado |
| Hosting de producción | Potencialmente toda la base | Alojar la aplicación | A definir; será "encargado del tratamiento" |
| Docker Hub / PyPI | Nada de usuarios | Build | No aplica |

No hay Analytics, fuentes externas ni otras APIs. Las únicas cookies son las de sesión y CSRF (esenciales, sin banner de consentimiento).

### 10.4 Marco legal (actualizado el 17/12/2026; revisión institucional pendiente)

- La Ley 21.719 (que reforma la Ley 19.628 y crea la Agencia de Protección de Datos Personales) se publicó el 13/12/2024 con vigencia desde el 1/12/2026.
- La **Ley 21.855**, publicada en el Diario Oficial el 23/11/2026, posterga esa vigencia al **15/10/2027**. Hasta entonces rige la Ley 19.628. El sistema se diseñó con las exigencias de la Ley 21.719, así que ya queda preparado para esa fecha.
- Al 21/10/2026 la Agencia no tenía consejo constituido (el Senado desechó la terna en mayo de 2026).
- La responsable de los datos es Duoc UC, no el equipo del proyecto. El texto de la política es un borrador técnico y no constituye asesoría legal.

**Implementado:** página pública `/privacidad/` (versión `v2026-1`), casilla de aceptación obligatoria en la inscripción pública, validada en el servidor, y registro de la aceptación en la auditoría.

**Pendiente de confirmar con Duoc UC** (marcado `[POR CONFIRMAR]` en la política):

- Razón social y datos de contacto del responsable.
- Base de licitud del tratamiento (la casilla no debería ser la única).
- Plazo de conservación de inscripciones, asistencia, correos y bitácora.
- Proveedor de correo y país de procesamiento (hoy Gmail, mientras no exista la cuenta institucional).
- Procedimiento y plazo de respuesta para ejercer derechos.

**Pendiente del proyecto:**

- Decidir qué hacer con `ip_address`, `user_agent` y `cambios_json` de la auditoría.
- Derecho a supresión: anonimizar, no borrar en cascada.
- Límite de intentos en la inscripción pública: implementado (`08a45f1`). El contador se guarda en la base de datos, compartido entre los procesos de Gunicorn, y detrás de un proxy cuenta por la IP real de cada estudiante (18.43).
- La pantalla de auditoría recorta visualmente el detalle (en la base está completo).
- IP real tras el proxy (`X-Forwarded-For`): hoy la bitácora guarda la IP interna de Docker.
---

## 11. Checklist antes de producción

**Secretos**
- [ ] Rotar `SECRET_KEY`, contraseña de la base de datos y credenciales de correo (quedaron expuestas en conversaciones).
- [ ] `.env` fuera del repositorio y de la imagen.

**Seguridad de Django**
- [ ] `DEBUG=False` y `ALLOWED_HOSTS` reales (el valor por defecto es `midominio.com`).
- [ ] Activar HTTPS: `SECURE_SSL_REDIRECT`, `SESSION_COOKIE_SECURE`, `CSRF_COOKIE_SECURE`, HSTS y `CSRF_TRUSTED_ORIGINS`. Desde `15e58c6` se configuran en `.env` (comentadas en `env.example`); falta activarlas al desplegar.
- [x] Reactivar el rate limiting: `RATELIMIT_ENABLE = True`, con `DatabaseCache` (compartido entre los procesos de Gunicorn) y `createcachetable` en `entrypoint.sh`. **Sigue pendiente:** detrás de un proxy, la clave `ip` debe usar la IP real del cliente.
- [ ] Límite de intentos en la inscripción pública (`08a45f1`): cuenta por `REMOTE_ADDR` sobre el caché de Django y funciona aunque `RATELIMIT_ENABLE` esté en `False`. Antes de publicar: (a) configurar la IP real del cliente (`X-Forwarded-For`), porque con una IP compartida 15 errores de cualquier estudiante bloquearían la inscripción para todos durante 15 minutos; (b) usar un caché compartido entre procesos de Gunicorn (por ejemplo Redis), o el tope efectivo es mayor; (c) revisar `CACHES` en `settings.py`.
- [x] Limpiar el bloque `"""..."""` sobrante al final de `settings.py` (`15e58c6`).
- [x] `EMAIL_BACKEND` y `DEFAULT_FROM_EMAIL` configurables en `.env` (`15e58c6`). Por defecto, consola; para enviar de verdad se activa el SMTP.
- [ ] Cuenta de correo institucional.

**Docker y despliegue**
- [ ] Compose de producción: sin el volumen `.:/app`, sin publicar el puerto 5432.
- [ ] Ejecutar el contenedor como usuario no root (hoy corre como root; pip lo advierte).
- [ ] Reintento robusto de conexión a la base al arrancar (problema 10).
- [ ] Usar la misma versión de PostgreSQL en desarrollo y producción (hoy 17 local contra 16 del contenedor).
- [ ] Nginx (o equivalente) delante, sirviendo `/static/` y `/media/`.
- [ ] Repetir la prueba de carga contra Gunicorn (sección 3.4).

**Datos**
- [x] Respaldos programados de la base **y** del volumen `media_volume` (`4be839b`, servicio `respaldo`, ver `respaldo/LEEME.md`). Falta definir la carpeta definitiva en el servidor. `docker compose down -v` sigue borrando ambos volúmenes.
- [ ] Excluir de ZIPs, imagen y repositorio: `*.sql`, `*.dump`, `cookies*.txt`, `dash_*.html`, `*.bak`, `.coverage`, `docs/htmlcov/` (los dumps contienen RUT, nombres y correos reales).
- [ ] Política de Privacidad y consentimiento en la inscripción pública: implementados (`6995dbb`, `ea3eb2a`). Falta la revisión y aprobación de Duoc UC (ver 10.4).
- [ ] Definir el borrado o anonimización de datos.

**Datos de prueba y carga de alumnos**
- [ ] No ejecutar nunca `seed_data` ni `perf_seed` en producción. `seed_data` crea `admin / admin12345` y otros usuarios con contraseñas fijas, y su `--flush` borra todos los alumnos, actividades, inscripciones, asistencias, carreras y jornadas. Idea: que se nieguen a correr con `DEBUG=False`.
- [ ] Antes de la primera importación real: respaldo de la base, `--simular` y revisar el resumen.
- [ ] Confirmar con Duoc UC la autorización de la carga y el formato real del archivo.

**Calidad**
- [x] Suite completa de tests en verde (736 pruebas al 16/11/2026), con 98 % de cobertura (ver 18.25).
- [ ] Usar Git (los ZIPs numerados, los `.bak` y las copias duplicadas indican que hoy el versionado es manual).

---

## 12. Observaciones a verificar

1. **"Inscritos" en Reportes.** En `reportes()`, el total de inscritos se calcula con `Inscripcion.filter(alumno__in=alumnos_ids)`, donde `alumnos_ids` son los alumnos **que asistieron**. Sin filtros, eso cuenta solo inscripciones de quienes asistieron y subestima la cifra. Revisar si es lo deseado. **Resuelto en `edd4e30`.**
2. **Desglose por tipo y filtro de Escuela.** `_construir_desglose_tipo()` recibe `carrera` y `jornada`, pero no `escuela`. Con el filtro de Escuela activo, los inscritos a talleres podrían no reflejarlo. **Resuelto en `edd4e30`.**
3. **Chips de filtros activos.** La condición del bloque de chips en `reportes.html` no incluye `escuela`, así que ese filtro no genera chip.
4. **CSS duplicado.** `.filters-bar`, `.filter-group` y `.filter-actions` están definidas dos veces en `styles.css` (secciones 2 y 8). La segunda pisa parte de la primera. Funciona, pero conviene unificarlas.
5. **`waitress`** sigue en `requirements.txt` aunque el contenedor usa Gunicorn (útil solo para correr local en Windows).

---

## 13. Backlog (de menor a mayor complejidad)

**Baja**
1. Confirmar y aplicar los ítems `[ENTREGADO – CONFIRMAR]` y el `LOGGING`.
2. Chip de filtro activo para Escuela y resto de observaciones (sección 12).
3. Tabla de minimización de datos. Candidato claro: `ip_address` y `user_agent` de `LogAuditoria`.

**Media**
4. Drag & drop de imágenes (ya existe `#drop-area`, que hoy solo abre el selector).
5. Eliminar metadatos EXIF de `Actividad.imagen` con Pillow.
6. Política de Privacidad y checkbox de consentimiento; luego Términos y Condiciones. El banner de cookies no aplica mientras solo haya cookies esenciales.

**Alta (requieren diseño previo)**
7. Derecho al olvido: anonimizar en vez de borrar en cascada, para conservar el historial de inscripciones y asistencias que alimenta los reportes.
8. Importador de alumnos desde Excel/CSV. Nueve decisiones abiertas: estado o bloqueo, separación de nombre y apellido, mapeo de jornada, matching de carrera, formato de RUT, comparación de cambios, filas inválidas, y el impacto de alumnos bloqueados en el resto del sistema.

**Muy alta (arquitectura)**
9. Soporte multi-sede, cola de tareas para correos masivos (hoy se envían dentro del request) y escala nacional (~112.000 estudiantes).

---

## 14. Comandos de uso diario

| Si cambiaste… | Ejecutá |
|---|---|
| `.py` o template `.html` | `docker compose restart web` |
| `.js` o `.css` | `docker compose restart web` (regenera el hash de los estáticos) |
| `requirements.txt`, `Dockerfile` o `entrypoint.sh` | `docker compose down`, `build`, `up` |
| `.env` | `docker compose up -d --force-recreate` |

Ver errores y logs: `docker compose logs -f web`. Crear superusuario: `docker compose exec web python manage.py createsuperuser`.

Importar alumnos: `docker compose exec web python manage.py importar_alumnos <archivo> --simular` y revisar el resumen; solo si es correcto, repetir sin `--simular`. El archivo debe estar dentro de la carpeta del proyecto para que el contenedor lo vea. Antes de la primera importación real, respaldar la base (ver 7.10).

Flujo con dos carpetas (desde el 26/10/2026): se edita y se prueba en `punto_participa_export` (VS Code y Docker; su `.env` lleva `COMPOSE_PROJECT_NAME=punto_participa_project` para reutilizar la misma base) y se sube desde `repo_historial\Codigo Proyecto\punto_participa_project`. Para pasar los cambios: `herramientas\sync.ps1 a-repo` (simula) y con `-Aplicar` (copia); luego `git status`, `git commit` y `git push` en la carpeta del repo. No se ejecuta `docker compose` desde la carpeta del repo. Lo que se borra o se renombra en `export` no se propaga: hay que hacerlo en el repo con `git rm`.

---

## 15. Estructura de referencia

```
manage.py
Dockerfile · docker-compose.yml · entrypoint.sh · .dockerignore · .env
requirements.txt · LEEME.md · .coveragerc
punto_participa/        settings.py · urls.py · wsgi.py · asgi.py
gestion/
  models.py · views.py · forms.py · admin.py · urls.py
  utils.py · permissions.py · decorators.py · middleware.py · context_processors.py
  tests*.py
  management/commands/  seed_data.py · perf_seed.py
  templates/gestion/    (base, login, dashboard, reportes, actividad_*, escaneo, usuarios, ...)
  static/gestion/       css/styles.css · js/*.js · js/vendor/chart.umd.js · img/
media/actividades/      (volumen Docker)
docs/                   CAMBIOS.md · coverage_report.txt · htmlcov/
```
16. Sesión posterior (01/10/2026) — bugs del formulario de actividad, observabilidad y limpieza
16.1 Cadena de bugs en el formulario de Crear/Editar Actividad [CONFIRMADO]

Reportado como "no guarda imágenes nuevas al editar". La investigación encontró 4 causas encadenadas, no una sola:

## 16. Anexo: correcciones del formulario de actividades (28/09)

Fechas no se prellenaban al editar. forms.py declaraba los 4 campos (fecha_inicio_fecha, fecha_inicio_hora, fecha_fin_fecha, fecha_fin_hora) sin fijar input_formats/format. Con LANGUAGE_CODE='es-es', Django formateaba la fecha como 28/09/2026, que el <input type="date"> del navegador no reconoce (exige AAAA-MM-DD) y descarta en silencio. Corregido fijando input_formats=['%Y-%m-%d'] / format='%Y-%m-%d' (y %H:%M para hora) en los 4 campos, sin depender del idioma configurado.
Checkboxes de Carreras/Jornadas se veían vacíos tras un reintento fallido. El template comparaba carrera.id in form.carreras.value: la primera carga compara enteros contra enteros (funciona), pero tras un POST inválido form.carreras.value vuelve como lista de strings — 24 in ["24", "15"] da False aunque sean "la misma" carrera. Visualmente parecía que el formulario "perdía" todo lo marcado. Corregido en actividad_form_partial.html comparando ambos lados con stringformat:"s" dentro de un {% with %} que captura form.carreras.value/form.jornadas.value una sola vez.
Imagen actual no se mostraba al editar. El #preview-container siempre estaba vacío al abrir el formulario de edición, sin forma de saber si la actividad ya tenía imagen. Corregido agregando una miniatura condicional ({% if form.instance.imagen %}) con la imagen guardada y una nota de que solo hace falta subir una nueva si se quiere reemplazar.
Causa raíz real de "no guarda nada, imagen incluida". La validación "la fecha de inicio no puede ser en el pasado" comparaba self.instance.fecha_inicio == fecha_inicio con precisión de microsegundos. Como fecha_inicio se reconstruye desde los campos separados (siempre en :00.000000) y el valor guardado en BBDD podía diferir en segundos/microsegundos, la comparación de "¿la fecha no cambió?" casi nunca era True — así que cualquier edición de una actividad con fecha ya pasada (algo común en un sistema con meses de datos de prueba) disparaba el error y Django rechazaba todo el formulario, incluida la imagen. Corregido comparando ambos datetimes truncados a minuto (.replace(second=0, microsecond=0)).

Las cuatro correcciones se verificaron en conjunto sobre la actividad de prueba id=98: fechas, horas, carreras, jornadas e imagen ya se conservan correctamente al editar.

16.2 Botón "+ Crear la primera" (estado vacío) sin reacción [CONFIRMADO]

El botón del estado vacío (cuando un Creador de Evento nuevo no tiene actividades propias) tenía id="btnNuevaActividadVacio", distinto al id="btnNuevaActividad" que escuchaba scripts.js. El click no disparaba nada, sin generar ningún error en consola ni petición de red — diagnosticado inspeccionando el HTML real del botón, ya que el comportamiento era indistinguible de un error silencioso de permisos. Corregido uniendo ambos ids en la misma condición del listener.

Nota para diagnóstico futuro: "sin red, sin consola, sin reacción" ante un click casi siempre significa que el selector del listener no coincide con el elemento real — revisar el id/clase exacto antes de sospechar de lógica de permisos o backend.

16.3 Cierre de modal sin aviso de cambios sin guardar [CONFIRMADO]

El botón X del modal de actividad ([data-modal-close]) cerraba siempre sin preguntar, aunque hubiera cambios sin guardar. Causa: listener duplicado — el bloque de cierre existía dos veces en scripts.js (uno en la sección de modales, sin aviso; otro agregado después en la sección de mensajes, con el confirm(...)). Ambos escuchaban el mismo evento; el primero cerraba el modal antes de que el segundo llegara a preguntar. Corregido eliminando el bloque duplicado y dejando solo el que incluye el confirm() condicionado a modal.id === 'actividadModal' && formActividadModificado.

16.4 Avisos de campo obligatorio en rojo [CONFIRMADO]

Los mensajes de validación de carreras/jornadas/cupos (tipo 'warning') se mostraban con el color por defecto del toast en vez de rojo. Corregido en mostrarMensaje(): la condición de clase .error ahora incluye tipo === 'warning' además de 'danger'/'error'.

16.5 LOGGING y flags de Gunicorn [CONFIRMADO]

Pendiente desde que un 500 en dashboard.html (sesión previa) no dejó ningún rastro en docker compose logs por tener DEBUG=False. Resuelto con dos cambios:

settings.py: bloque LOGGING con handler de consola para el logger django.request (nivel ERROR), que ahora vuelca el traceback completo de cualquier excepción no manejada a los logs del contenedor sin necesitar DEBUG=True.
entrypoint.sh: agregados --access-logfile - y --error-logfile - al comando de Gunicorn, para que registre cada request (método, ruta, código de respuesta, referer, user-agent) en stdout.

Verificado en vivo: docker compose logs -f web ya muestra una línea de acceso por cada navegación.

16.6 Dockerfile: resiliencia ante redes que bloquean HTTP [CONFIRMADO]

Durante la migración a un segundo computador (ver sección 10), una red con restricciones bloqueaba el puerto 80 hacia los repositorios de Debian (403 Forbidden en apt-get update). En esa ocasión el problema se sorteó cambiando a datos móviles, sin aplicar el fix. Se decidió dejarlo aplicado de forma preventiva:

dockerfile
RUN sed -i 's|http://deb.debian.org|https://deb.debian.org|g; s|http://security.debian.org|https://security.debian.org|g' /etc/apt/sources.list.d/debian.sources && \
    apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libpq-dev \
    gettext \
    && rm -rf /var/lib/apt/lists/*

Reescribe las URLs de los repositorios a HTTPS (puerto 443) antes de instalar paquetes, ya que ese puerto suele estar permitido incluso en redes restrictivas. Verificado con docker compose build --no-cache: el log de apt-get muestra explícitamente Hit:1 https://deb.debian.org/..., confirmando que la reescritura se aplica.

Detalle operativo: tras editar el Dockerfile, si un primer intento de rebuild muestra el mismo tamaño de archivo (992B) en vez del esperado tras el cambio, el archivo no llegó a guardarse antes del build — verificar con Get-Content Dockerfile y, si hace falta forzar que Docker ignore cualquier capa cacheada de un build previo, usar docker compose build --no-cache.

16.7 Chip de filtro activo para "Escuela" en Reportes [CONFIRMADO]

La fila de "Filtros activos" no se mostraba cuando el único filtro aplicado era Escuela, porque la condición {% if request.GET.actividad or ... %} no incluía ese parámetro. Corregido: agregado request.GET.escuela a la condición, y agregado el chip individual correspondiente (mismo patrón que los demás: muestra el valor y permite quitarlo sin afectar el resto de los filtros activos).

16.8 CSS duplicado de filtros [CONFIRMADO]

.filters-bar, .filter-group y .filter-actions estaban definidos dos veces en styles.css (sección 2, cerca del header, y sección 8, "FILTROS"). Por orden de cascada, la sección 8 era la que realmente se aplicaba; la sección 2 era código muerto. Eliminado el bloque duplicado de la sección 2, dejando una sola fuente de verdad. Verificado visualmente: sin cambios en la apariencia de los filtros (confirma que la sección 8 ya mandaba).

16.9 Revisión de minimización de datos (models.py)

Análisis campo por campo de Alumno, UsuarioSistema, LogAuditoria y NotificacionCorreo:

Alumno.rut: confirmado que debe permanecer en texto plano, no hashearse — el sistema necesita mostrarlo en pantalla y buscarlo con múltiples formatos (con/sin puntos, con/sin guion), algo que un hash no permite.
LogAuditoria.user_agent: candidato a eliminar o reducir a una categoría simple (móvil/escritorio) — hoy guarda el string completo del navegador sin que se le vea uso real en el sistema.
LogAuditoria.ip_address: mantener, pero definir una política de retención (purga tras 6–12 meses) en vez de conservarlo indefinidamente.
LogAuditoria.cambios_json: campo declarado pero nunca poblado por ningún registrar_log() actual — decidir si se implementa su uso o se elimina.
UsuarioSistema.rut: ya es opcional en el modelo (null=True, blank=True) con fallback automático; revisar si aporta algo más allá de "parecerse" al alumno.
Resto de campos de Alumno (nombres, apellidos, correo, carrera, jornada) y de NotificacionCorreo: confirmados como obligatorios, con uso funcional directo y verificable en el código (escáner, invitaciones, reportes).

[PENDIENTE] decidir e implementar las acciones sobre user_agent, ip_address y cambios_json; documentar la política de retención resultante en la Política de Privacidad.

17. Backlog actualizado (tras la sesión del 01/10/2026)

Media complejidad

Drag & drop real de imágenes en el formulario de actividad (hoy #drop-area solo abre el selector de archivos al hacer click, sin manejar el evento drop)
Limpiar metadatos EXIF de Actividad.imagen con Pillow
Política de Privacidad + checkbox de consentimiento en inscripción pública (incorporar los hallazgos de minimización de datos, sección 16.9)
Migrar el envío de correos de la cuenta Gmail personal a una institucional

Alta complejidad

Derecho al olvido / borrado de datos (conecta con la política de retención de ip_address de logs)
Importador de alumnos desde Excel/CSV (9 decisiones de diseño sin resolver)

Muy alta complejidad

Evolución arquitectónica: multi-sede, cola de tareas para correos masivos, escala nacional

En curso

Pruebas vista por vista: completadas Dashboard, Reportes y el formulario de Actividad (con los bugs de la sección 16.1–16.4 ya resueltos). Pendientes: lista de actividades, detalle de actividad, participantes, notificaciones, escáner, usuarios, auditoría.

Observaciones sin verificar, siguen abiertas

El KPI "Inscritos" en Reportes podría estar subcontando (solo cuenta inscripciones de alumnos que también asistieron)
El desglose por tipo (masivas/talleres) no aplica el filtro de Escuela


---

## 18. Sesión del 11–12/11/2026: sugerencias del Punto Estudiantil `[CONFIRMADO]`

En la reunión con el Punto Estudiantil surgieron ocho sugerencias. Se ordenaron junto con lo que
quedaba del plan original en bloques: P0 (técnicos), P-UI (unificación visual), P1 (participación y
reportes), P2 (escáner), P3 (correo), P4 (datos y privacidad) y P6 (actividades con invitación). Todo lo
de esta sección está aplicado, probado y subido a GitHub.

### 18.1 Catálogos de lugares, escuelas y carreras

| Commit | Cambio |
|---|---|
| `b426725` | Modelo `Lugar` (migración `0026`). El lugar de una actividad se elige de un desplegable; la migración unifica las variantes que solo diferían en mayúsculas o espacios. Filtro por lugar en Actividades y Reportes. |
| `05cbfe7` | Pantalla **Catálogos** para lugares: agregar, renombrar (actualiza las actividades), bloquear y eliminar si nada lo usa. |
| `7adce20` | Lugares que piden número (migración `0027`): se elige "Sala" y se escribe el número (1203, 2203), en vez de una opción por sala. Se muestra como `Actividad.lugar_completo`. |
| `f4c553c` | Escuelas (modelo `Escuela`, migración `0028`) y carreras en Catálogos. Renombrar una carrera es **corregir**: si tiene alumnos, pide confirmación. Si es otra carrera, se crea la nueva y se bloquea la antigua sin tocar el historial. |
| `e337416` | Pruebas del límite de intentos con el reloj congelado: fallaban de vez en cuando al cruzar el borde de una ventana de tiempo. |

### 18.2 Respaldo automático (historia 008)

`4be839b`: servicio `respaldo` en `docker-compose.yml` con `pg_dump -Fc` de la base y `tar` de
`media_volume`, cada `RESPALDO_CADA_HORAS`. Guarda los diarios durante `RESPALDO_DIAS` días y el
primero de cada mes de forma permanente (`mensuales/`), que forma el histórico completo. Incluye una
prueba de recuperación (`verificar.sh`), que restaura en una base temporal y compara los conteos de cada
tabla, y una restauración (`restaurar.sh`) que exige `--confirmo` y respalda antes de reemplazar. La
carpeta es configurable porque la ubicación definitiva todavía no está decidida. Guía: `respaldo/LEEME.md`.

### 18.3 P0: técnicos (`15e58c6`)

- `settings.py`: se eliminó el bloque de texto muerto; `DEBUG`, `ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS`,
  HTTPS, HSTS, proxy y correo se leen del `.env`.
- `requirements.txt` pasado a UTF-8.
- Color de cada escuela en el catálogo (migración `0029`), con los colores oficiales de las escuelas que
  ya existían; los gráficos lo leen en una sola consulta.

### 18.4 P-UI: unificación visual

| Commit | Cambio |
|---|---|
| `8aca1d7` | Etiquetas de plantilla `ui` (`icono`, `acciones_filtro`, `chips_filtros`): botones de fila y de filtro como íconos con aviso al pasar el mouse; chips de filtros activos automáticos; mascota y globo en el encabezado; buscador en Actividades (sin quitar filtros ni el aviso "Tip"). |
| `51996a9` | El resto de las pantallas. Menú **Exportar** con la descripción de cada archivo, filtro por **tipo** en Reportes (historia 005) y buscador en Usuarios. Guía de estilo en `docs/GUIA_ESTILO.md`. |
| `25bae13` | Pestañas de Reportes con nombre claro ("Por actividad" y "Por escuela y carrera"), descripción y color para la activa. La pestaña elegida se mantiene al recargar, filtrar y paginar (`?vista=detalle`). |
| `ff1fd2c` | Íconos SVG en el menú y en todas las pantallas, en lugar de los símbolos de texto (▦ ◎ ⌖ …). Una prueba revisa que no reaparezcan. Arreglado el menú en celular, que se abría detrás del contenido. Los modales enfocan el primer campo real (antes, el token oculto). |

### 18.5 P1: participación y reportes

| Commit | Cambio |
|---|---|
| `5d5ceed` | **Foto académica** (migración `0030`): cada inscripción y asistencia guarda la carrera, la escuela y la jornada del alumno en ese momento. La migración llena los registros existentes con los datos actuales. Corregir el nombre en Catálogos corrige también la foto. |
| `cc84663` | Reportes e Inicio filtran y agrupan con la foto. Exportaciones nuevas en `gestion/exportaciones.py`: resumen por actividad, participación por escuela, carrera y jornada, listado de participantes y libro completo. Excel con fechas reales, encabezado fijo, autofiltro y hoja Información; CSV con `;` y coma decimal. Solo Administrador y creador de lo suyo; cada descarga queda en la auditoría. Las direcciones anteriores siguen funcionando. |
| `36369e8` | Panel **De la invitación a la asistencia** en el detalle de actividad: invitados, inscritos, asistieron y no asistieron, con la lista de quienes no fueron. Antes de que empiece la actividad no muestra "no asistieron" ni el porcentaje. |
| `fa3e595` | Pantalla **Alumnos** (`/alumnos/`): directorio con buscador, ficha con historial y bloqueo manual con motivo (migración `0031`). **La nómina respeta el bloqueo manual**: antes, la siguiente importación reactivaba a todos los que venían en el archivo. "Importar" pasa a estar dentro de Alumnos. |

### 18.6 P2: escáner

| Commit | Cambio |
|---|---|
| `57d0797` | Turnos guardados (modelo `TurnoEscaneo`, migración `0032`): empiezan al elegir la actividad y terminan con "Finalizar turno", que muestra el resumen; ambos quedan en la auditoría. Contador en vivo: lo registrado en el turno, el total de la actividad, los operadores en turno (aunque lleven 0) y cuántos lleva cada uno. Se actualiza con cada registro y cada 15 s (`/escaneo/contador/`). |
| `5e39ae6` | La actividad se elige de una lista con buscador, con las que están en curso primero. El `<select>` se cerraba solo dentro del modal en Linux. |

Errores corregidos en el camino: al elegir la actividad aparecía un aviso que había que cerrar, y mientras
estaba abierto la pistola no escribía en el campo; al agregar un registro a la lista se borraba el nombre
del registro anterior; y el método aparecía siempre como "RUT".

### 18.7 P6: actividades con invitación

Se pidió que algunas actividades se crearan con una lista de invitados subida en Excel o CSV y que
pudieran incluir acompañantes. Lo acordado con el Punto: en la lista van solo alumnos; la planilla trae
RUT, nombre, carrera y correo; el alumno responde desde su enlace y registra a sus acompañantes con RUT o
pasaporte y nombre; todos los invitados tienen el mismo máximo de acompañantes; quien no está en la lista
se agrega en la entrada; no hay cupo total; y los datos se guardan el mismo tiempo que todo lo demás.

| Commit | Cambio |
|---|---|
| `37b1126` | Tipo **Con invitación** y campo `acompanantes_por_invitado` (de 0 a 10), modelos `Invitado` y `Acompanante` (migración `0033`). Pantalla **Invitados** (`/actividades/<id>/invitados/`) con carga del Excel o CSV, vista previa con errores y avisos por fila (`gestion/invitados.py`), plantilla para descargar y quitar a quien no ha entrado. Un RUT con dígito verificador incorrecto ya no se acepta como pasaporte. Estas actividades no tienen página pública (404). |
| `93f6e76` | Página pública `/invitacion/<token>/` (`views_invitacion_publica.py`): el alumno confirma o rechaza, registra a sus acompañantes y acepta la Política de Privacidad. Puede cambiar la respuesta hasta que empiece la actividad. Límite de 30 respuestas por minuto por IP y `noindex`. Envío de invitaciones con el enlace personal, a los pendientes o también a quienes no han respondido, con el tope `MAX_INVITACIONES_POR_ENVIO` (migración `0034`). Botón para copiar el enlace. El envío por carrera queda bloqueado en este tipo, porque le habría escrito a toda la nómina. |
| `c158c35` | Escáner (`gestion/escaner_invitacion.py`): registra a invitados y acompañantes con su documento. Si la persona no está en la lista, ofrece agregarla: un alumno de la nómina entra como invitado "agregado en la entrada" y una persona externa como acompañante de un invitado con cupo. Los alumnos bloqueados no entran. El contador compara a los que entraron con los esperados. |
| `9d07fa6` | Reportes, detalle y exportaciones: inscritos son los que confirmaron y asistentes los que entraron. Panel del detalle con invitados, confirmados, rechazados, sin responder, entraron y acompañantes. Columna **Acompañantes** en el resumen y **Participa como** en el listado de participantes. |

Pruebas nuevas: `tests_invitados`, `tests_invitacion_respuesta`, `tests_escaner_invitacion` y
`tests_reportes_invitacion`.

### 18.8 Cancelación de inscripciones y lista de espera (13–15/11/2026)

| Commit | Cambio |
|---|---|
| `5bac5e5` | H002: la página del taller usa los textos del backlog, "Sin cupos disponibles" y "Evento ya realizado". Un taller cancelado tenía el mismo aviso que uno terminado; ahora dice "Taller cancelado". |
| `a10f836` | Cancelación de inscripciones (`gestion/cancelaciones.py`, `views_cancelacion.py`, migración `0035`). Al inscribirse llega un correo de confirmación con un enlace personal (`Inscripcion.token`). El alumno cancela con ese enlace hasta 24 horas antes del inicio; el Administrador o el creador, desde Participantes, hasta que empiece. La fila pasa a `InscripcionCancelada` (historial) y el cupo se devuelve: así los conteos de inscritos, el escáner y los reportes no necesitan filtrar estados. No se cancela a quien ya tiene asistencia. |
| `bce4fe3` | Lista de espera (`gestion/lista_espera.py`, modelo `ListaEspera`, migración `0036`). En un taller lleno, la página ofrece anotarse con el RUT; anotarse no inscribe. Al cancelar una inscripción se avisa por correo a todos los de la lista y el cupo es para el primero que se inscribe. Panel de lista de espera en Participantes. |

Pruebas nuevas: `tests_cancelacion` y `tests_lista_espera`. La prueba que comprobaba que al inscribirse no
se enviaba correo cambió: ahora se envía exactamente uno, el de confirmación.

### 18.9 Documentación del curso (15/11/2026)

Documentos 01 y 02 en revisión 03, 04 en revisión 02 y 05 en revisión 03, rearmados sobre las plantillas
oficiales (`23dbacd`): casos de uso en UML 2.5, diagramas al día, propuesta de valor con indicadores y
mejoras de la contraparte como adicionales en el backlog, sin cambiar pesos ni prioridades. Se ordenaron las
actas, se agregó la licencia GNU GPL v3 y se ocultaron datos personales en la evidencia de pantallazos.

### 18.10 P3: carga masiva de usuarios (`df687c1`)

Pantalla **Importar usuarios** (`/usuarios/importar/`, solo Administrador; `gestion/usuarios_masivos.py` y
`views_usuarios_masivos.py`). Lee un Excel o CSV con nombre, correo, rut y rol; la columna usuario es opcional y,
si no viene, se toma lo que está antes de la @ del correo. Mismo flujo que la importación de la nómina: vista
previa en la sesión y confirmación, que vuelve a validar contra la base. Las reglas son las de la creación
individual. Las filas cuyo usuario, RUT o correo ya existen se omiten con el motivo: la carga nunca modifica
cuentas. Cada cuenta nueva queda activa y sin contraseña utilizable, y la persona recibe un correo con un enlace
que vence para crear su contraseña (el mismo mecanismo de recuperar contraseña); así ninguna clave viaja por
correo. Sin migraciones. Pruebas en `tests_usuarios_masivos`.

### 18.11 P4: retención de datos y anonimización (`f033cfe`)

Decisiones del Punto: la base principal guarda dos años y el histórico queda en los respaldos mensuales; la
auditoría (con la IP y el navegador) también se guarda dos años; antes de borrar se avisa a los Administradores
para que verifiquen los respaldos. Con esto quedan resueltos el pendiente de la sección 16.9 y el derecho al
olvido del backlog.

- **Retención** (`retencion.py`, comando `retencion`, servicio `tareas` en `docker-compose.yml`). Una vez al día
  se revisa si hay actividades terminadas o registros de auditoría de más de `RETENCION_ANIOS` años. Si los hay,
  se abre un proceso (`AvisoRetencion`) con la fecha de corte y un plazo de 10 días, y se avisa por correo a todos
  los Administradores; los recordatorios salen a los 7 y 3 días mientras nadie actúe. Nada se borra solo: si el
  plazo vence, el aviso se repite cada día. El borrado lo ejecuta un Administrador desde el Inicio, con una casilla
  que confirma que verificó el respaldo mensual y la prueba de recuperación. Se borra solo lo anterior a la fecha
  de corte anunciada, queda en la auditoría con su nombre y todos los Administradores reciben un correo que dice
  quién lo hizo. Si dos lo intentan, el segundo ve que ya estaba hecho.
- **Anonimización** (`anonimizacion.py`, ficha del alumno). Reemplaza el nombre, el RUT y el correo del alumno,
  de sus invitaciones y acompañantes y de los registros de auditoría que lo nombran; lo deja bloqueado y lo saca
  de las listas de espera. Se conservan la carrera, la escuela, la jornada y la participación, así los reportes no
  cambian. Hay que escribir ANONIMIZAR para confirmar.
- La Política de Privacidad explica el plazo de dos años y la supresión. Migración `0037_retencion`. Pruebas en
  `tests_retencion`.

### 18.12 Gráficos del Inicio y de Reportes (`ff893a4`)

A pedido del equipo, sin cambiar la forma de ningún gráfico (líneas, barras verticales y donas):

- **Actividades programadas, en curso y finalizadas** (Inicio) no se entendía: "Programadas" contaba todas las
  actividades e incluía a las otras dos líneas, "En curso" contaba las de estado Activa (publicadas, no las que
  están ocurriendo) y "Finalizadas" casi siempre daba 0 porque ese estado no cambia solo. Además los meses salían
  en inglés, se avanzaba de a 30 días y las curvas suavizadas inventaban valores entre meses. Ahora se llama
  "Actividades terminadas, en curso y próximas": cada actividad cuenta una vez en el mes en que empieza, el estado
  sale de las fechas, no se cuentan las canceladas, los meses van en español con el actual marcado y se ve el mes
  siguiente.
- **Inscritos y asistentes** (Inicio): solo talleres que ya empezaron (antes los futuros aparecían con 0
  asistentes y parecía inasistencia), los 8 más recientes, con una lista numerada y el porcentaje de asistencia.
- **Barras de actividades** (Inicio y Reportes): número bajo cada barra y lista con el nombre completo, de mayor a
  menor. En Reportes, las 10 con más asistentes.
- **Donas de carreras**: tonos del color de la escuela para que dos carreras de la misma escuela no queden iguales,
  y leyenda con cantidad y porcentaje. En la pestaña Detalle las carreras van agrupadas por escuela.
- Escuelas y jornadas con cantidad y porcentaje en la leyenda. Cada gráfico tiene una línea de ayuda. Pruebas en
  `tests_graficos_inicio`.

### 18.13 Orden de los archivos (15/11/2026)

Sin cambios en lo que hace el sistema (las 747 pruebas pasan igual y las URL conservan sus nombres).

- **Pruebas** (`a0cc974`): las 50 pasaron a `gestion/tests/`. Se borraron 8 imágenes que ninguna pantalla
  usaba (unos 10 MB) y el reporte de cobertura de octubre.
- **Vistas:** `views.py` (2.346 líneas) y los nueve `views_*.py` se repartieron en `gestion/views/`, un
  archivo por tema (cuentas, inicio, actividades, inscripciones, invitaciones, escáner, reportes,
  exportaciones, usuarios, alumnos, catálogos y auditoría), más `comun.py` con lo que usan varias pantallas.
  `exportaciones.py` y `escaner_invitacion.py` también entraron a la carpeta porque son vistas. `urls.py`
  quedó agrupado igual. Cada archivo explica arriba qué contiene y `views/__init__.py` tiene el índice.
- **Redundancias eliminadas:** `_exportar_excel` y `_exportar_csv` (reemplazadas por el exportador de
  Reportes; sus pruebas ahora prueban ese exportador), el alias `_get_perfil_o_none`, `_filtrar_inscripciones`
  (igual a `_filtrar_por_foto`), `_id_valido` y `_id_o_none` (iguales a `utils.id_o_none`), el largo máximo
  del nombre del acompañante definido dos veces y un `import re` repetido en `utils.py`. Cada archivo de vistas
  tiene su propio registro de errores (`logger`).
- **Servicios y correos:** los 7 módulos de lógica que no dependen de una pantalla (anonimización,
  cancelaciones, importador de alumnos, invitados, lista de espera, retención y usuarios masivos) pasaron a
  `gestion/servicios/`, y las 7 plantillas de correo a `templates/gestion/correos/` (sin el prefijo `email_`).
- Para correr una prueba suelta: `python manage.py test gestion.tests.tests_escaner_turno`.

### 18.14 Páginas públicas y correos con la imagen de la actividad

La página de inscripción a talleres mostraba el logo grande de la mascota aunque la actividad tuviera imagen, la
invitación no la mostraba y ningún correo la llevaba. Ahora las cuatro páginas públicas comparten una portada
(`includes/portada_actividad.html`) con la imagen, el tipo y el título (una sola vez); sin imagen, una franja con
la mascota. Los estados se ven en grande y la casilla de la Política de Privacidad quedó alineada. Los correos
comparten cabecera con logos e imagen (`correos/_cabecera.html`), el recuadro de fecha, horario y lugar
(`correos/_datos_actividad.html`) y el pie; las imágenes usan la dirección completa (`{% url_absoluta %}`).
Se corrigió "¡Súmate al Charla…" y "cronograma de las sesiones". Pruebas en `tests_portada_publica`.

### 18.15 Revisión de QA de Diverson (15/11/2026)

Revisó permisos, vistas críticas, privacidad, resistencia y pruebas integrales sobre la versión `48d3684`. Sus
cambios se integraron a la estructura nueva:

- **Escáner:** propuso que el Creador de Evento escaneara solo las actividades que creó. El equipo decidió
  (16/11/2026) que los tres roles escaneen cualquier actividad activa, porque en el Punto se reparten el
  registro; las pruebas comprueban ahora que el Creador ve, elige y registra en actividades de otros. De su
  propuesta quedó que, si la actividad deja de estar activa, el turno se cierra.
- **Middleware:** el cambio obligatorio de contraseña ya no atrapa cualquier error, solo la falta de perfil.
- **Pruebas nuevas (10):** perfil inactivo y usuario sin perfil no entran; contraseña temporal obliga al cambio;
  cuenta inactiva no recibe el correo de recuperación ni puede restablecer; actividad finalizada entre las dos
  etapas del escáner no registra; el Creador y el Administrador ven todas las actividades en el escáner y el
  Creador puede elegir y registrar en las de otros.
- **`.gitattributes`** en la raíz: los `.sh` siempre con fin de línea LF, también en Windows. Con CRLF fallan
  dentro de Docker (respaldo y tareas).
- **`media/` en `.gitignore`:** las imágenes que suben los usuarios nunca se suben a GitHub, aunque alguien corra
  el sistema fuera de Docker.

Su observación sobre el consentimiento quedó resuelta en la sección 18.16.

### 18.16 Consentimiento guardado en el registro (16/11/2026)

Observación de QA de Diverson: la aceptación de la Política de Privacidad solo quedaba en la auditoría, que se
borra a los dos años y que, si fallaba al guardarse, dejaba la inscripción sin evidencia. Ahora la inscripción, la
anotación en la lista de espera y la respuesta a una invitación guardan **qué versión aceptó la persona y cuándo**
(`politica_version` y `politica_aceptada`, migración `0038_consentimiento_privacidad`). Al cancelar, la evidencia
pasa al historial de cancelaciones. La versión vigente está en un solo lugar (`VERSION_POLITICA` en `models.py`) y
la página de la Política la muestra. El Listado de participantes trae las columnas "Política aceptada" y "Aceptó
el". Los registros anteriores quedan con esos campos vacíos: su evidencia sigue en la auditoría. Pruebas en
`tests_consentimiento`, incluida una en que falla la auditoría.

### 18.17 Pruebas ordenadas por tema y sin repetidas (16/11/2026)

Los 52 archivos `tests_*.py` sueltos pasaron a 10 carpetas dentro de `gestion/tests/` (cuentas_y_permisos,
actividades, inscripciones, invitaciones, escaner, reportes, alumnos, catalogos, datos y sistema), con los datos
comunes en `base.py`. Primero se movieron las clases completas sin tocarlas y se comprobó que seguían pasando las
771. Después se redujeron a **645**:

- Pruebas que solo cambiaban el dato de entrada (formatos de RUT, validación de documentos, colores, número de
  sala, lectura del escáner, archivos ilegibles) pasaron a tablas de casos con `subTest`. Se conservan todos los
  casos: si uno falla, el informe dice cuál.
- La matriz de permisos quedó como una tabla de 27 pantallas por 4 perfiles (sin sesión, Administrador, Creador
  y Registrador). Antes revisaba unas 12 pantallas en pruebas sueltas; ahora incluye Alumnos, Catálogos, las
  importaciones y la edición de una actividad ajena.
- Se quitaron 16 pruebas repetidas fuera de la matriz: la misma acción con la misma revisión en dos archivos. En cada par
  quedó la versión más completa.

Verificación: se midió la cobertura antes y después. No se perdió ninguna línea probada y la matriz nueva cubre 9
líneas que antes nadie probaba.

### 18.18 Dirección de taller con una masiva y páginas de error propias (16/11/2026)

Al abrir `/taller/<id>/` con una actividad masiva aparecía una página en blanco que decía "Not Found", en inglés.
Ahora esa dirección lleva a la página pública de la masiva (`/actividad/<id>/`), igual que la página pública ya
llevaba los talleres a su inscripción. Las actividades con invitación siguen sin página pública: cada invitado
tiene su enlace personal.

El sistema tampoco tenía páginas propias de error, así que mostraba las de Django. Se agregan `404.html` ("Esta
página no existe") y `500.html` ("Algo salió mal"), con el encabezado, los colores y el contacto de Punto
Estudiantil. No muestran detalles internos. La de error interno no usa etiquetas propias del sistema, para que se
pueda mostrar aunque algo más esté fallando. Pruebas en `inscripciones/tests_inscripcion_publica`.

### 18.19 Revisión de otras páginas de error (16/11/2026)

Después del caso anterior se abrieron todas las direcciones del sistema con cada perfil (sin sesión, Administrador,
Creador y Registrador), con cada tipo de actividad, con una actividad inexistente y con datos inválidos, por GET y
por POST. Aparecieron dos situaciones parecidas:

- **Página en blanco (405)** al abrir desde el navegador una dirección que solo funciona con un botón: enviar
  invitaciones, quitar un invitado, cancelar una inscripción desde Participantes, bloquear o anonimizar a un alumno
  y ejecutar el borrado de retención. Pasa, por ejemplo, al recargar justo después de apretar el botón. Django no
  permite configurar una página para este error, así que `PaginaMetodoNoPermitidoMiddleware` muestra `405.html`
  ("Esta dirección se usa desde un botón") cuando la abre una persona. Los pedidos de los botones no cambian.
- **Error 500 en vez de "ya no existe"** al eliminar una actividad que otra persona acababa de eliminar, y al
  previsualizar o enviar invitaciones de una actividad inexistente. El manejo general de errores atrapaba el "no
  existe". Ahora responde 404 con "La actividad ya no existe. Recarga la página."

También se agregaron páginas propias para los errores 400, 403 y formulario vencido (`403_csrf.html`, cuando un
formulario estuvo abierto demasiado tiempo), que antes saldrían en inglés. Todas las páginas de error comparten
`error_base.html`. Pruebas en `sistema/tests_paginas_error`. Al repetir la revisión no quedó ninguna dirección con
página en blanco, en inglés o con error 500.

### 18.20 Pie de página único (16/11/2026)

El pie estaba copiado en nueve plantillas, cada una con un texto distinto, letra de 11 px y un "2026" que casi no
se veía. "Soporte Técnico" apuntaba a `#` (a ninguna parte) y las pantallas de contraseña mandaban a
`soporte@duoc.cl`, que no es el correo del Punto. Ahora todas incluyen `includes/pie.html`: una franja azul con la
línea amarilla arriba (como el encabezado abajo) y tres columnas, Punto Participa, contacto del Punto Estudiantil
(Sede Alameda, Av. España 8, `puntoestu@duoc.cl`) y enlaces (Política de Privacidad y www.duoc.cl), más el año
tomado de la fecha actual. En celular las columnas quedan una bajo la otra. Prueba en `sistema/tests_interfaz`.

### 18.21 Actividades de varias sesiones, parte 1: sesiones y escáner (16/11/2026)

El Punto hace talleres y actividades de varias sesiones y a veces entrega certificados de participación, así
que necesita saber a cuántas sesiones vino cada persona. Hasta ahora el sistema guardaba una sola asistencia
por actividad: en la segunda sesión el escáner respondía "ya fue registrada". Decisiones del equipo: todas las
actividades pueden tener varias sesiones (también las con invitación); cumple quien llega a un porcentaje
mínimo de sesiones, definido por actividad (75 % por defecto); el sistema entrega el listado de quienes cumplen,
no los certificados; y un taller acepta inscripciones hasta que termina su primera sesión.

Esta primera parte deja la base:

- **`Sesion`**: toda actividad tiene al menos una. Las que ya existían quedan con una sesión (la 1, con sus
  mismas fechas). En las de una sola sesión, la sesión sigue las fechas de la actividad, así que todo funciona
  como antes.
- **`AsistenciaSesion`**: a qué sesiones vino cada alumno, invitado o acompañante, una vez por sesión.
  `Asistencia` y el ingreso del invitado siguen diciendo "vino a la actividad" (al menos a una sesión): de eso
  dependen reportes, gráficos, la ficha del alumno y la retención, que no cambian.
- **Migración `0039_sesiones`**: crea las sesiones y pasa a la sesión 1 las asistencias e ingresos que ya
  existían, con su hora, método y operador. Se probó con los datos de prueba completos: 21 actividades, 128
  asistencias, 1 invitado y 2 acompañantes, sin diferencias.
- **Escáner**: registra en la sesión del día (si ese día no hay sesión, en la última que ya empezó) y muestra
  "sesión 2 de 3" con sus horas. El operador puede elegir otra sesión a mano, y eso queda en la auditoría. Una
  persona se registra una vez por sesión; el contador y "TOTAL EN ESTA SESIÓN" son de la sesión elegida. El
  resumen del turno suma todas las sesiones.
- Asistencias e ingresos creados por otro camino (datos de prueba, admin, `perf_seed`) quedan igual en su sesión.

Lo que sigue: el formulario para crear y editar las sesiones (con el porcentaje mínimo y la inscripción hasta
el fin de la primera sesión) y, después, el listado de quienes cumplen, los reportes y las páginas públicas.
Pruebas en `escaner/tests_sesiones`.

### 18.22 Actividades de varias sesiones, parte 2: formulario (16/11/2026)

- **Formulario**: debajo de las fechas de siempre (que son la primera sesión) hay un bloque "Sesiones
  adicionales" con "Agregar sesión": cada sesión lleva su día, hora de inicio y hora de término. Con sesiones
  adicionales aparece "Asistencia mínima para cumplir (%)", 75 por defecto. Quien crea una actividad de una
  sola sesión no ve ningún cambio. Lo maneja `gestion/js/sesiones_form.js`; el bloque está en
  `includes/sesiones_form.html` y se usa en el formulario de la ventana y en el de página completa.
- **Reglas**: las sesiones adicionales van después de la primera y no se cruzan; una sesión nueva o cambiada no
  puede ser en el pasado (las ya realizadas que no cambian, sí se aceptan); hasta 30 sesiones; una sesión con
  asistencias registradas no se puede quitar. Las sesiones se numeran por fecha y la actividad termina con la
  última. Las asistencias quedan en su sesión aunque cambie el número.
- **Inscripción**: un taller acepta inscripciones hasta que termina su primera sesión. Con una sola sesión
  sigue igual (hasta que termina).
- **Dónde se ven las sesiones**: el detalle de la actividad (con el porcentaje mínimo), las páginas públicas
  (actividad, inscripción, cancelación e invitación) y los correos listan las sesiones con su día y horario.
- **Arreglo**: al editar una actividad, el formulario mostraba la fecha y la hora en UTC, 3 horas corridas (una
  actividad de las 10:15 aparecía a las 13:15). Si se guardaba sin corregirla, la actividad quedaba movida.
  Ahora muestra la hora de Chile. Conviene revisar las actividades que se editaron antes de este arreglo.

Pruebas en `actividades/tests_sesiones_form`. Lo que sigue (parte 3): el listado de quienes cumplen el mínimo,
para los certificados, y la asistencia por sesión en Participantes, Reportes y las exportaciones.

### 18.23 Actividades de varias sesiones, parte 3: quiénes cumplen (16/11/2026)

- **Regla**: cumple quien asistió al menos al mínimo de sesiones de la actividad (`asistidas × 100 ≥ mínimo ×
  sesiones`). Con una sola sesión, cumple quien asistió. Está en un solo lugar,
  `servicios/sesiones.cumplimiento()`, que usan la pantalla y el reporte.
- **Personas que se cuentan**: en talleres, los inscritos confirmados y quien asistió; en masivas, quien asistió;
  en las con invitación, los invitados que no dijeron que no, sus acompañantes y quien ingresó.
- **Reporte "Asistencia por sesión"** (Reportes, menú Exportar, y en el "Libro completo", que ahora trae cuatro
  hojas): una fila por persona y actividad con sesiones de la actividad, sesiones asistidas, cuáles ("1, 2,
  4"), porcentaje, mínimo y Cumple. Mismas reglas que el listado nominal: solo el Administrador y el creador de
  cada actividad, con los filtros de la pantalla y registro en la auditoría.
- **Participantes**: en una actividad de varias sesiones, tabla con una columna por sesión (✓ si asistió), "2 de
  3 (67 %)", si cumple y el botón para descargar el reporte. El detalle de la actividad también ofrece la
  descarga.

Con esto queda completo lo de varias sesiones. El sistema entrega la lista de quienes cumplen; los certificados
se siguen haciendo fuera del sistema, como se decidió. Pruebas en `reportes/tests_sesiones`.

### 18.24 Revisión de las pruebas de varias sesiones (16/11/2026)

Se midió qué líneas del sistema recorre cada una de las 49 pruebas nuevas de las partes 1 a 3, comparándolas con
las 320 de escáner, actividades, reportes, inscripciones e invitaciones. Ninguna repite una prueba que ya
existía: las que pasan por el mismo código revisan algo distinto (75 % por defecto, inscripción durante la
primera sesión, que la sesión siga las fechas de la actividad, la conversión de los datos). Sí había cinco pares
dentro de las nuevas que eran la misma acción con una variante pequeña; se juntaron conservando todas las
revisiones (filas vacías, quitar todas las sesiones, una actividad de una sola sesión en pantalla, "en curso" y
subir el mínimo). Quedan 697 pruebas.

### 18.25 Código que no se ejecutaba y rutas de error sin probar (16/11/2026)

Cobertura medida con toda la suite: **95 % → 98 %** (de 213 a 92 líneas sin probar, sin contar migraciones,
comandos de administración ni el admin de Django).

- **Código que no se podía ejecutar, quitado**: en `views/actividades.py`, la segunda revisión de que el término
  sea posterior al inicio (ya la hace el formulario), un "plan B" de cupos para un caso que no existe (y que
  además recalculaba los cupos por segunda vez: ya lo hace `ActividadForm.save`), la conversión de un formato de
  fecha antiguo (`2026-11-20T10:00`) que el formulario ya no envía y una respuesta de error que nunca se daba. En
  `views/cuentas.py`, el aviso "tu cuenta no tiene un rol": el rol es obligatorio en la base de datos.
- **Pruebas nuevas de rutas de error reales**: inicio de sesión con usuario o clave vacíos, con un rol que no es
  del sistema y con clave temporal; cambio de clave sin perfil, con la cuenta desactivada, vacía o igual a la
  actual; Guardar usuario con identificadores inválidos o inexistentes y nombres de usuario repetidos o no
  permitidos; importaciones sin archivo, con archivo grande, demasiadas filas o acción desconocida; filas con
  errores en la carga masiva de usuarios; crear y editar en página completa, editar una actividad ajena por AJAX,
  confirmación con inscritos y asistentes, edición forzada en la auditoría; filtro por fecha de creación;
  Catálogos sin cambios (no dejan registro) y con nombres repetidos; acciones repetidas sobre un alumno;
  cancelar una inscripción inexistente, de un taller cancelado o a menos de 24 horas; lista de espera sin RUT;
  escáner con datos malos al elegir la actividad, turno inexistente y lecturas vacías; búsqueda y filtro de la
  lista de invitados; filtros de período y tipo del Inicio. La matriz de permisos suma Notificaciones de una
  actividad ajena.
- **Correo caído**: confirmación de inscripción, aviso de la lista de espera, aviso de retención y bienvenida de
  la carga masiva. En todos, la acción principal se completa igual y el fallo queda registrado.
- **Arreglo en las pruebas**: las dos pruebas de "SMTP caído" usaban un servidor de correo de prueba
  (`BackendCorreoFallido`) que se perdió al reorganizar las carpetas, porque solo se nombraba como texto. Pasaban
  por la razón equivocada (Django no encontraba la clase). Ahora está en `tests/base.py` (`CORREO_FALLIDO`) y una
  prueba de resguardo revisa que todo servidor de correo nombrado en las pruebas exista.

Lo que queda sin probar a propósito: choques entre dos operadores en el mismo instante (`IntegrityError`),
errores "inesperados" genéricos y algunos límites de intentos por minuto. Probarlos exigiría simular fallas
internas sin probar nada real. Quedan 736 pruebas.

### 18.26 Estructura del repositorio según la plantilla de la carrera (25/11/2026)

El profesor publicó la estructura que deben tener los repositorios del Capstone: el código en `src/` y la
configuración de Docker en `maquinasVirtuales/`. Se reorganizó así, sin cambios en lo que hace el sistema:

- `Codigo Proyecto/` pasó a `src/` (aplicación Django y maqueta estática).
- `docker-compose.yml`, `Dockerfile`, `entrypoint.sh`, `env.example`, `respaldo/` y `tareas/` pasaron a
  `maquinasVirtuales/`. `.dockerignore` pasó a `Dockerfile.dockerignore`, junto al Dockerfile.
- Los comandos `docker compose` se ejecutan ahora desde `maquinasVirtuales/`, y ahí va el `.env`.
- `docker-compose.yml` tiene `name: punto_participa_project`. Sin él, Docker tomaría el nombre de la carpeta
  nueva y crearía volúmenes vacíos: la base de datos y las imágenes parecerían perdidas.
- La imagen se construye con la raíz del repositorio como contexto. `Dockerfile.dockerignore` deja entrar solo
  el código y `entrypoint.sh`, que ahora va en `/usr/local/bin` porque el código se monta encima de `/app`.
- El servicio `tareas` lee su script desde `maquinasVirtuales/tareas`, y `web` monta `maquinasVirtuales/` en
  solo lectura para las pruebas que revisan la configuración.
- Carpetas `Fase 3/Evidencias Grupales` y `Fase 3/Evidencias Individuales`.
- Pruebas nuevas: el compose conserva el nombre de los volúmenes y monta el código desde `src/`, y el script de
  `tareas` existe con fin de línea de Linux. Quedan 738 pruebas.

### 18.27 Escáner: el campo de registro primero (25/11/2026)

Al abrir el escáner, el campo para escanear quedaba bajo el turno y los contadores, y en un notebook había que
bajar para llegarle. Ahora la columna izquierda parte con "Registrar asistencia" (campo y botón), sigue con la
tarjeta del turno (actividad, sesión, Cambiar actividad y Finalizar turno) y termina con los tres contadores; el
panel "En vivo" con los últimos registros y el resumen por operador queda a la derecha. En celular van en ese
mismo orden, uno bajo el otro (antes el panel "En vivo" quedaba primero). Sin actividad elegida se ve solo la
tarjeta "Elegir actividad": se quitó el recuadro repetido "Sin actividad seleccionada".

La tarjeta del turno muestra la imagen de la actividad como miniatura, para confirmar de un vistazo que se está
registrando en la correcta. Sin imagen, la tarjeta queda como antes. No cambia nada de lo que hace el escáner.
Pruebas en `escaner/tests_turno` (orden de la pantalla y miniatura). Quedan 742 pruebas.

### 18.28 Imágenes livianas y miniaturas (25/11/2026)

La imagen de cada actividad se guardaba en su tamaño original (hasta 5 MB). Las páginas públicas la descargaban
completa, y mostrar miniaturas en el escáner habría obligado a bajar todas las imágenes enteras.

- **Al subirla** (`ActividadForm.clean_imagen`, `servicios/imagenes.py`): se gira según la orientación de la cámara
  (antes una foto vertical de celular podía quedar acostada), se le quitan los metadatos como antes y, si es más
  grande, se achica a 1600 px por su lado mayor. Una foto de celular de varios MB queda en unos cientos de KB, sin
  diferencia visible. Se mantiene el formato (JPEG, PNG o WEBP), así los correos se siguen viendo en Outlook. Los
  GIF se guardan tal cual, para no perder la animación.
- **Miniatura** (`Actividad.imagen_miniatura`, migración `0040`): un JPEG de 160 px, de unos 10 KB, que se crea
  al guardar la actividad (señal en `servicios/imagenes.py`), se cambia si cambia la imagen y se borra si se quita.
  La usan la lista "Elegir actividad" del escáner (con carga diferida; las actividades sin imagen muestran un
  ícono) y la tarjeta del turno.
- **Imágenes anteriores:** `python manage.py optimizar_imagenes` muestra qué achicaría y cuántas miniaturas
  faltan; con `--aplicar` lo hace. Reemplaza los archivos grandes, así que antes conviene respaldar.
- **Retención:** al borrar una actividad vieja se borran la imagen y su miniatura.

Pruebas en `actividades/tests_imagenes` (tamaño, orientación, transparencia, GIF, miniatura, comando y
retención). Quedan 758 pruebas.

### 18.29 Escáner: indicadores en la fila del título (25/11/2026)

Los tres indicadores del turno (registrados en tu turno, total de la sesión o actividad y operadores en turno)
pasaron a la fila del título, en formato compacto, entre el nombre de la pantalla y la mascota. Así queda a la
vista, sin bajar, todo lo que el operador mira mientras escanea: los números, el campo para escanear y, a la
derecha, los últimos registros; la tarjeta del turno va bajo el campo. Si no caben al lado del título (pantallas
de menos de 1200 px) bajan a su propia fila; en celular quedan los tres en una fila. Sin actividad elegida no se
muestran. Siguen actualizándose en vivo. Prueba del orden en `escaner/tests_turno`.

### 18.30 Ventanas que se cerraban con un clic afuera (25/11/2026)

Un clic fuera de la ventana de crear actividad la cerraba y se perdía lo escrito. Se revisaron todas las ventanas
emergentes del sistema. Las que se completan o deciden algo ahora solo se cierran con la X o con "Cancelar", no
con un clic afuera ni con Esc (`data-modal-persistent`), y las que tienen formulario preguntan antes de cerrar si
hay cambios sin guardar (`data-modal-confirmar-cierre`, en `scripts.js`). Al guardar no preguntan.

| Ventana | Ahora |
| --- | --- |
| Crear y editar actividad | Solo X o Cancelar; avisa si hay cambios sin guardar |
| Crear y editar usuario | Ya ignoraba el clic afuera; ahora también avisa si hay cambios |
| Agregar en la entrada (escáner, con invitación) | Solo X o Cancelar; avisa si hay cambios |
| Enviar invitaciones | Solo los botones. Antes, la X o un clic afuera se saltaban el envío obligatorio de los talleres; ahora la X hace lo mismo que "Ahora no" |
| Elegir actividad, confirmar asistencia, avisos y mensajes | Sin cambios: se cierran también con un clic afuera o Esc, porque no hay nada que perder |

En el escáner, se cierre como se cierre la confirmación o el aviso, el campo queda vacío y con el cursor listo
para la siguiente lectura (antes, al cerrar con un clic afuera, el documento leído quedaba en memoria).

Las pruebas de Django no ejecutan JavaScript: `sistema/tests_ventanas` revisa las marcas de cada ventana, que
toda ventana con campos sea persistente (resguardo para ventanas nuevas) y que el código que las lee siga en los
`.js`. El comportamiento se probó en el navegador (clic afuera, Esc, X y Cancelar, con y sin cambios).
Quedan 762 pruebas.

### 18.31 Correos con un diseño nuevo, igual en todos los programas (25/11/2026)

La previsualización de las invitaciones ya era igual al correo enviado (usan la misma plantilla), pero el diseño
tenía puntos débiles: Outlook para Windows ignoraba parte de los estilos, con las imágenes bloqueadas quedaba un
texto suelto arriba y la versión de texto simple decía una sola línea, sin fechas, lugar ni enlace. Se rehicieron
los 7 correos.

- **Una base común** (`correos/_base.html`) armada con tablas y estilos en línea, que se ven igual en Outlook,
  Gmail y el celular, con piezas compartidas: etiqueta, botón, recuadro de aviso, fechas, lugar y enlace escrito.
  Se quitaron `_cabecera`, `_datos_actividad` y `_pie`.
- **Línea de vista previa:** lo que muestra la bandeja junto al asunto (fecha, lugar y qué hacer).
- **Fechas como hojas de calendario**, una por sesión, cada una con su enlace "Agregar a Google Calendar". Las
  actividades públicas traen además un archivo `.ics` con todas las sesiones para Outlook, Apple y Android
  (`/calendario/<id>.ics`, `servicios/calendario.py`). Las actividades con invitación no lo tienen porque son
  privadas, y las canceladas tampoco.
- **Invitación a talleres:** cupos que quedan con una barra; si está lleno, el botón lleva a la lista de espera.
  Debajo del botón, un recuadro destacado recuerda cancelar si después no se puede ir.
- **Imagen para correos:** al guardar la imagen de una actividad se crea una versión JPEG de 1200x600 (unos
  50 KB, campo `imagen_correo`, migración 0041). Siempre tiene el mismo alto y un afiche vertical no se recorta:
  va entero al centro sobre la misma imagen difuminada. Con las imágenes bloqueadas queda un recuadro azul con el
  título. `optimizar_imagenes --aplicar` la crea para las actividades anteriores y la retención la borra junto
  con la imagen.
- **Texto para registrar asistencia** igual en todos: "registra tu asistencia con el encargado, con tu app Vivo
  Duoc, tu cédula de identidad o tu RUT".
- **Versión de texto simple completa:** cada correo tiene su `.txt` con los mismos datos y enlaces que el
  `.html`. Los dos salen de `servicios/correos.armar()`, la misma función que usa la previsualización.

Pruebas nuevas (`invitaciones/tests_diseno_correo`): la previsualización es carácter por carácter el correo
enviado, el texto simple trae fecha, lugar y enlaces, cupos y lista de espera, sesiones, `.ics` (escape, líneas
de 75 bytes, 404 para invitación y cancelada), Google Calendar en UTC, imagen de 1200x600 sin recortar afiches,
y que los 7 correos usan la misma base. Quedan 778 pruebas.

### 18.32 Imagen genérica para las actividades sin imagen (25/11/2026)

Las actividades sin imagen propia muestran ahora una imagen genérica de su tipo: taller (fondo amarillo con
lápices, reglas y ampolletas), actividad abierta (azul con megáfonos, estrellas y notas) y actividad con
invitación (azul oscuro con marco dorado, sobres y medallas). Las tres llevan la mascota de Punto Participa a la
izquierda y no tienen texto, porque el tipo y el título ya aparecen encima o debajo.

- Son archivos fijos del sistema (`static/gestion/img/genericas/`), cada uno en tres tamaños: 1600x800 para la
  portada pública y el detalle, 1200x600 para los correos y 160x160 para el escáner y las listas. No se copian
  a la actividad ni a la base de datos: si el creador o el Administrador le sube una imagen propia, esa la
  reemplaza solo en esa actividad. Cambiar las genéricas requiere un instalador.
- El modelo entrega la que corresponde (`url_imagen`, `url_imagen_correo`, `url_miniatura`,
  `usa_imagen_generica`) y la usan los correos, la portada pública, el detalle, el listado de actividades, el
  Inicio y el escáner. Se quitaron los recuadros grises "sin imagen".
- En la portada pública con imagen genérica, el tipo y el título van a la derecha para no tapar la mascota.
- Se corrigió de paso que la portada con imagen no ocupaba todo el ancho en computador (quedaba un espacio
  blanco a la derecha).
- El formulario dice ahora "Recomendado: horizontal, 1600x800 px. Si no subes una, se usa la imagen genérica
  del tipo de actividad." (antes recomendaba 200x150).

Pruebas: los nueve archivos existen con su tamaño y formato, cada tipo usa la suya, no se copia a la actividad,
y la usan el correo, la portada y el escáner. Quedan 781 pruebas.

### 18.33 Horario de registro en el escáner (25/11/2026)

La lista para elegir actividad mostraba todas las activas, también las que terminaron hace semanas: nada pasa
una actividad a "Finalizada" al cumplirse su fecha, así que se acumulaban. Y el escáner aceptaba registros a
cualquier hora, incluso días después. Decisión del jefe de proyecto: se registra desde **una hora antes** hasta
**una hora después** de cada sesión, y fuera de ese rango solo corrigen el **Administrador** o el **creador de
la actividad**.

- `servicios/horario_registro.py` tiene la regla (margen en `REGISTRO_MARGEN_MINUTOS`, 60 por defecto). En las
  de varias sesiones vale la sesión en que se registra.
- **Lista para elegir:** las que tienen el registro abierto (primero las en curso) y las que lo abren en las
  próximas 24 horas, con la hora en que abren. Al Administrador (todas) y al creador (las suyas) se les muestran
  aparte las demás activas, en "Fuera de horario, solo para corregir", la más reciente primero. El Encargado de
  Registrar no puede elegir una actividad fuera de esa lista.
- **Al escanear fuera de horario:** el Encargado recibe un aviso con el horario ("El registro todavía no abre:
  empieza el 26/11 a las 08:30" o "ya cerró: era hasta..."). El Administrador o el creador registran igual y la
  auditoría lo guarda como "Registro fuera de horario", con la palabra "Corrección". Vale también para las
  actividades con invitación (invitados, acompañantes y "Agregar en la entrada").
- La pantalla del escáner avisa el estado: "Listo para escanear", "Fuera de horario: corrección" o "Registro
  cerrado", con una franja que explica qué hacer.

Pruebas nuevas en `escaner/tests_horario` (margen de una hora a cada lado, varias sesiones, qué ve cada rol en
la lista, que el Encargado no puede elegir una terminada, aviso antes y después, registro normal dentro del
margen, corrección del Administrador y del creador con auditoría, y que el creador no corrige actividades de
otros). Las pruebas del escáner que no tratan del horario lo dejan abierto con `HorarioAbierto` (tests/base.py).
Quedan 793 pruebas.

### 18.34 Estado según la fecha, escáner más limpio y aviso antes de corregir (25/11/2026)

- **Estado que se muestra:** una actividad activa cuya fecha de término ya pasó se muestra como **Finalizada**
  en el Inicio, el listado, el detalle y las exportaciones, sin cambiar el estado guardado (así el escáner deja
  corregir). Las activas se muestran como **Próxima** o **En curso** (`Actividad.estado_mostrado`,
  `includes/estado_actividad.html`). El filtro "Activa" del listado ya no trae las terminadas y "Finalizada" sí
  las trae (`Actividad.vigente_q` / `finalizada_q`). Los contadores del Inicio (activas, finalizadas, talleres
  sin cupos, sin inscritos, cupos disponibles) dejan de contar las terminadas. Se corrigió de paso que el
  listado mostraba "Próxima" en todas las activas (comparaba con una variable que no existía).
- **Inicio, "hoy":** usaba la fecha de UTC, así que entre las 21:00 y las 24:00 "hoy" era el día siguiente.
  Ahora usa la fecha de Chile (`timezone.localdate`).
- **Lista del escáner:** las actividades fuera de horario del Administrador y del creador van plegadas en
  "Corregir una actividad fuera de horario (N)", así la lista del día solo muestra las que se van a realizar o
  están en curso. Si lo que se busca está ahí, se despliega solo. Cada actividad lleva su tipo con el color de
  siempre (Taller azul, Masiva verde, Con invitación morado) y un borde del mismo color.
- **Antes de aceptar una corrección:** la ventana de confirmar (y la de "Agregar en la entrada") avisa
  "Fuera de horario: esta actividad terminó el 23/11 a las 11:00. Si confirmas, el registro queda en la
  auditoría como corrección hecha por <nombre>". La auditoría guarda además el motivo ("fuera de horario:
  terminó el ...").

Pruebas nuevas: `actividades/tests_estado_mostrado` y casos en `escaner/tests_horario` (aviso antes de aceptar,
sin aviso dentro del horario, motivo en la auditoría, lista plegada y colores). Quedan 801 pruebas.

### 18.35 Revisión: que lo mostrado corresponda a los datos reales (25/11/2026)

Revisión de todo el sistema buscando casos como el de "Activa" en actividades ya realizadas.

- **Fechas en hora de UTC:** el detalle de Reportes mostraba la fecha de la actividad en UTC (una actividad a las
  22:30 salía con el día siguiente); también el aviso "ya había ejecutado este borrado el..." y el nombre de los
  turnos en el administrador. Ahora usan la hora de Chile.
- **"Promedio asistentes" del Inicio:** dividía por todas las actividades, también las que aún no ocurren y las
  canceladas, así que bajaba cada vez que se creaba una actividad. Ahora divide por las que ya empezaron.
- **"Tasa de talleres" (Inicio y Reportes):** contaba los inscritos de talleres que todavía no empiezan, donde
  nadie puede haber asistido; la tasa bajaba sin motivo. Ahora se calcula con los talleres que ya empezaron. El
  total de inscritos se sigue mostrando completo.
- **Etiqueta del Inicio:** decía "Actividades activas en curso" y contaba también las próximas. Ahora dice
  "Actividades próximas o en curso".
- **Plazo de conservación:** la Auditoría y la Política de Privacidad decían "dos años" fijo; ahora muestran el
  valor configurado (`RETENCION_ANIOS`).
- Dirección del pie (Av. España 8, Santiago Centro, metro República): confirmada con fuentes públicas.

Quedan para decidir (no se cambiaron): el límite de invitaciones por envío, las columnas "Cupos" y "Tasa" de
las masivas (siempre vacías) y confirmar el correo puntoestu@duoc.cl con el Punto.

Pruebas nuevas en `reportes/tests_datos_reales`. Quedan 806 pruebas.

### 18.36 Créditos del equipo (25/11/2026)

- **Pie de página:** con sesión iniciada, una línea discreta con "Desarrollado por Gabriel González, Pablo
  Rebolledo y Diverson Nonnombre, proyecto Capstone de Ingeniería en Informática, Duoc UC Sede Alameda". En las
  páginas públicas (inscripción, invitación, política) dice solo "Desarrollado por estudiantes de Ingeniería en
  Informática, Duoc UC Sede Alameda", sin nombres. Los correos no llevan créditos.
- **Página "Acerca de"** (`/acerca/`, pública, enlazada desde el pie): nombres completos y rol de cada
  integrante (como en el README), licencia GPL v3 con el aviso de copyright y el enlace al código fuente.
- Pendiente: confirmar con el Punto Estudiantil que acepta los créditos en las páginas públicas.

Pruebas nuevas en `sistema/tests_creditos`. Quedan 809 pruebas.

### 18.37 Revisión de pruebas duplicadas (30/11/2026)

Se revisaron las 809 pruebas con un análisis del código (no a mano), en cuatro pasadas:

1. **Mismo nombre en la misma clase** (la segunda tapa a la primera y una nunca corre): ninguna.
2. **Mismo código**, también con otros nombres de variables: un par. "El usuario con contraseña temporal es
   llevado a cambiarla" estaba dos veces, en `cuentas_y_permisos/tests_usuarios` y en `tests_contrasenas`. Se
   quitó la de `tests_usuarios`; queda la de `tests_contrasenas`, que es donde corresponde.
3. **Misma pantalla, mismo usuario y mismas verificaciones**: 15 grupos, todos con datos de entrada distintos
   (por ejemplo, cupo 0 y cupo vacío, o fecha igual y fecha anterior). No son duplicados: cada una prueba un
   caso diferente.
4. **Pruebas sin verificaciones**: 16, todas verifican a través de una función auxiliar (`revisar`,
   `_revisar`, `_assert_controlada`) o porque fallan si el dato no tiene el formato (`strptime`). Ninguna pasa
   sin revisar nada.

Hay nombres repetidos entre archivos distintos (por ejemplo, `test_faltan_columnas` en la carga de alumnos y en
la de usuarios), pero prueban pantallas distintas. Quedan 808 pruebas.

### 18.38 Cobertura actualizada y prueba de rendimiento (30/11/2026)

- **Cobertura:** 98 % (97,7 % de 4.772 líneas), medida de nuevo con el código actual. El README trae el
  comando para medirla dentro de Docker.
- **Rendimiento:** prueba técnica con 10.065 alumnos, 3 operadores en el escáner a la vez, 30 inscripciones
  simultáneas en un taller y 5 usuarios navegando. Registro completo en el escáner: 125 ms de mediana y 173 ms
  en el percentil 95; ninguna pantalla pasó de 0,6 s y no hubo errores, duplicados ni descuadres de cupos.
  Método, resultado y script en `docs/rendimiento/`. No reemplaza la prueba de usabilidad con operadores.

### 18.39 Correo de contacto del Punto y sin enlace a duoc.cl (02/12/2026)

Acordado con Francisco, del Punto Estudiantil, en la reunión del 02/12/2026.

- **Correo de contacto:** `puntoestudiantil_alameda@duoc.cl` reemplaza a `puntoestu@duoc.cl` en el pie de
  página, las páginas públicas (actividad, inscripción, invitación y cancelación), las páginas de error, la
  Política de Privacidad y el pie de todos los correos.
- **Sin enlace a www.duoc.cl:** se quita del pie de página, de las tarjetas públicas y de las páginas de error.
  La prueba del pie revisa que no vuelva a aparecer.
- **Cuenta que envía los correos:** la crea el equipo con el nombre "Punto Estudiantil Alameda"; se configura en
  `.env` (`EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD` y `DEFAULT_FROM_EMAIL`), sin cambios en el código.

808 pruebas.

### 18.40 Política de Privacidad sin marcas pendientes (02/12/2026)

- Se quitan las seis marcas "[POR CONFIRMAR: …]" que se veían en la página pública. Donde faltaba un dato se deja
  un texto general que no inventa nada: el historial se conserva el plazo de la sección 6, los datos se usan solo
  para los fines indicados y según la ley chilena de protección de datos, el correo sale por un proveedor externo
  y las solicitudes se responden según el procedimiento y los plazos de Duoc UC y la ley.
- Fecha de la política: diciembre de 2026. La versión (`VERSION_POLITICA`) no cambia porque no cambian los datos
  que se tratan ni para qué, así que no se vuelve a pedir el consentimiento.
- Prueba nueva: la página no muestra marcas pendientes.
- La prueba de configuración revisaba el remitente del `.env` de cada equipo y fallaba al usar "Punto Estudiantil
  Alameda". Ahora revisa el valor por defecto escrito en `settings.py` y que el código no tenga cuentas reales.

809 pruebas.

### 18.41 El usuario es lo que está antes de la @ del correo (03/12/2026)

Para que cada persona recuerde su usuario sin anotarlo, sea su correo @duoc.cl o @duocuc.cl.

- **Crear una cuenta:** el campo Usuario ya no se escribe: se completa solo con lo que está antes de la @ del
  correo, en minúsculas (`pa.rojas@duoc.cl` entra como `pa.rojas`). El servidor lo calcula igual, aunque el
  formulario mande otro valor.
- **Editar una cuenta:** si cambia el correo, el usuario cambia con él; el sistema avisa al Administrador con
  qué usuario entrará la persona desde ahora y lo deja en la auditoría ("Cambio de usuario"). Si el correo no
  cambia, la cuenta conserva su usuario, así que bloquear o cambiar el rol no cambia cómo inicia sesión nadie, y
  las cuentas creadas antes de esta regla siguen igual.
- **Mismo nombre, distinto dominio:** si `pa.rojas@duoc.cl` ya tiene cuenta, `pa.rojas@duocuc.cl` se rechaza con
  un mensaje claro, porque no puede haber dos usuarios iguales. Los alumnos de la nómina no son cuentas de
  usuario, así que un funcionario que además estudia en Duoc no choca consigo mismo.
- **Importación masiva:** el usuario siempre sale del correo; la columna `usuario` ya no está en la plantilla y,
  si un archivo la trae, se ignora. Se revisa primero si el correo ya tiene cuenta.
- El inicio de sesión no cambia: se entra con el usuario.
- Pruebas: se ajustan las que creaban usuarios con nombre libre y se agregan las del usuario que sale del
  correo, la cuenta antigua que conserva su usuario y el cambio de correo con su registro en la auditoría.

812 pruebas.

### 18.42 El envío de invitaciones muestra su resultado (04/12/2026)

Al probar en un servidor con correo real se vio que, al terminar el envío, la página se recargaba sin decir
cuántas invitaciones salieron: el resumen se escribía en la ventana justo antes de cerrarla.

- Al terminar, la página se recarga y muestra el resumen: "Se enviaron 8 invitaciones.". Si falla algún correo,
  lo dice y remite a Notificaciones de la actividad; si no hay alumnos activos en las carreras y jornadas, avisa
  que no se envió ninguna.
- Si se alcanza el límite por envío (`MAX_INVITACIONES_POR_ENVIO`), el aviso dice cuántos alumnos quedaron sin
  invitar. Antes ese corte no se informaba.
- Si el envío no se puede hacer (sin permiso, actividad borrada, sin conexión), el error queda en la ventana y el
  botón Enviar vuelve a estar disponible; antes quedaba en "Enviando…".
- Pruebas: las de envío, fallo SMTP y límite revisan ahora también el mensaje; la del límite cubre además el caso
  sin alumnos activos. No se agregan pruebas nuevas.

812 pruebas.

### 18.43 IP real detrás del proxy: auditoría y límites de intentos (04/12/2026)

En el servidor de prueba, con Caddy recibiendo el HTTPS, la auditoría mostraba la misma IP (172.18.0.1, la de
Docker) para todas las personas. El problema de fondo era el límite de intentos del login (5 cada 15 minutos
por IP): como todos llegaban con la IP del proxy, el límite era uno solo para todo el sistema y bastaban cinco
inicios de sesión de cualquiera para dejar sin entrar a los demás por 15 minutos. Lo mismo con el límite de
inscripciones y de respuestas a invitaciones.

- Con `USAR_PROXY_HTTPS=True` (ya se usa en producción para el HTTPS) el sistema toma la IP real de la última
  dirección de `X-Forwarded-For`, la que agrega nuestro propio proxy; las anteriores las puede escribir quien
  visita, así que no se usan. Si el valor no es una IP, se usa la del proxy.
- La usan la auditoría, el límite del login y recuperar contraseña, y los de inscripción e invitaciones
  (`RATELIMIT_IP_META_KEY`). El escáner ya limitaba por usuario.
- Sin proxy (el notebook con Docker) no cambia nada: el encabezado se ignora.
- Pruebas: las de IP de la auditoría, límite del login e inscripción desde otra IP revisan también el caso con
  proxy. No se agregan pruebas nuevas.

812 pruebas.

### 18.44 Guía de despliegue y prueba de rendimiento en un servidor (17/12/2026)

El sistema se instaló en un servidor de prueba en Azure (Ubuntu 24.04, 2 vCPU y 8 GB) para probarlo con HTTPS y
correo real. Esta entrada deja por escrito lo que se hizo y lo que se aprendió. No cambia el código.

- `maquinasVirtuales/DESPLIEGUE.md`: instalación en un servidor Linux, paso a paso. Docker, `.env` con claves
  nuevas, Caddy para el HTTPS, correo por SMTP, encabezados de seguridad, respaldos y actualizaciones.
- `docs/rendimiento/`: resultado de la prueba en el servidor y el script `rendimiento_servidor.sh`, que la repite
  en una base aparte y la borra al terminar. El `LEEME` explica además que los RUT que crea `perf_seed` no
  sirven para el escáner, y que `preparar.py` los cambia por RUT válidos.
- `README.md`: estado del proyecto tras la defensa, enlaces corregidos a `docs/` (apuntaban a la carpeta
  antigua `Codigo Proyecto`) y pendientes actualizados.
- §10.4: la Ley 21.855 posterga la Ley 21.719 al 15/10/2027.

Hallazgos de las pruebas en el servidor:

- Las invitaciones enviadas desde una cuenta Gmail a un dominio nuevo cayeron en spam en algunos buzones. En la
  app de Gmail para iPhone eso desactiva el botón *Inscribirme*. El enlace de texto del correo sigue sirviendo.
- Escaneo de encabezados (Mozilla Observatory): nota C (55) sin configurar; B (75) con HSTS, `Permissions-Policy`
  y sin el encabezado `Server`. Falta la política de contenido (CSP).
- Rendimiento: en la máquina de Azure, compartida con la aplicación en uso, el registro en el escáner tarda
  239 ms de mediana, contra 125 ms en la prueba del 30/11. La diferencia viene de la máquina (sus 2 vCPU son un
  núcleo con dos hilos) y del disco SSD estándar. Ninguna operación tuvo errores.

812 pruebas.

### 18.45 Pruebas automáticas en GitHub Actions (29/12/2026)

Las 812 pruebas ahora corren solas en GitHub. No cambia el código del sistema.

- `.github/workflows/pruebas.yml`: en cada `push` a `main` y en cada pull request levanta PostgreSQL 16, instala
  las dependencias con Python 3.12, revisa la configuración (`manage.py check`), comprueba que no falten
  migraciones y corre la suite en paralelo con cobertura. Las claves que usa son solo de prueba.
- `README.md`: insignia con el estado de las pruebas y explicación en la sección 9. La cobertura medida hoy es
  97,7 % de 4.817 líneas.

### 18.46 Dependencias con fallas de seguridad actualizadas (29/12/2026)

GitHub avisaba de 62 fallas conocidas en cuatro dependencias. Se subieron a las versiones que las corrigen:

| Paquete | Antes | Ahora | Fallas corregidas |
|---|---|---|---|
| Pillow | 12.3.0 | 13.0.0 | 43 |
| Django | 6.1 | 6.1.4 | 16 |
| certifi | 2026.7.22 | 2026.11.20 | 2 |
| sqlparse | 0.6.0 | 0.6.1 | 1 |

Las 812 pruebas pasan con las versiones nuevas. Queda una falla de Pillow sin versión corregida
(GHSA-rr9w-vmjp-9cg9): afecta solo a `ImageMath`, que el sistema no usa.

### 18.47 Pendiente

- **Plan original:** prueba de usabilidad del escáner con operadores (H001) y ubicación definitiva de los
  respaldos. El criterio del backlog ya dice "límite por usuario".
- **P3, correo:** cuenta institucional para enviar los correos. El envío por SMTP ya funciona con una cuenta
  Gmail del proyecto.
- **Mejoras detectadas en el servidor de prueba** (ninguna impide usar el sistema):
  - El bloqueo por intentos de inicio de sesión muestra la página *"No tienes acceso"*. Debería decir que hubo
    demasiados intentos y cuánto esperar.
  - El envío de invitaciones deja esperando la pantalla mientras salen los correos y tiene un tope de 15 por
    envío. Lo indicado es una cola que procese el servicio `tareas`.
  - La auditoría no registra los inicios de sesión. Conviene registrar al menos los fallidos.
  - Política de contenido (CSP). Requiere quitar los scripts y estilos escritos dentro de las plantillas.
  - Revisión de la importación de alumnos: mostrar el RUT con formato y el nombre en las tablas, y listar los
    alumnos nuevos.
  - Escáner: leer el QR o el código de la cédula con la cámara del celular, para no depender del lector.
  - Sin modo sin conexión: si se corta la red, no se puede registrar hasta que vuelva.
- **P4, datos:** confirmar con Duoc UC los datos institucionales de la Política (razón social, base de licitud,
  plazo de los respaldos mensuales y plazo de respuesta), que hoy van en términos generales.
