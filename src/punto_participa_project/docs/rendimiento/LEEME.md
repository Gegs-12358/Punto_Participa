# Prueba de rendimiento (30/11/2026)

Mide cuánto tarda el servidor en responder con una base de volumen y varios usuarios a la vez. Es una prueba
técnica: no reemplaza la prueba de usabilidad con operadores reales, que sigue pendiente.

> **Nunca en producción.** Esta prueba usa datos inventados (`perf_seed`) en una base aparte. No la corras
> sobre la base del Punto Estudiantil.

## Resultado

Servidor: Gunicorn con 3 procesos y `DEBUG=False`. Equipo: máquina virtual Linux con 2 núcleos (Intel Xeon
2,1 GHz) y 7 GB de RAM, PostgreSQL 16. Datos: 10.065 alumnos, 222 actividades, 10.125 asistencias y 50.433
registros de auditoría.

| Operación | Solicitudes | Mediana (ms) | Percentil 95 (ms) | Máximo (ms) | Errores |
| --- | ---: | ---: | ---: | ---: | ---: |
| Escáner: registro completo (leer + confirmar), 3 operadores a la vez | 150 | 125 | 173 | 275 | 0 |
| Inscripción pública, 30 alumnos en el mismo instante | 30 | 465 | 794 | 794 | 0 |
| Pantalla Inicio, 5 usuarios a la vez | 30 | 352 | 489 | 585 | 0 |
| Pantalla Reportes, 5 usuarios a la vez | 30 | 348 | 487 | 513 | 0 |

El detalle de todas las operaciones está en `resultado_2026-11-30.json`. Después de la prueba la base tenía
exactamente 150 asistencias nuevas y 30 inscripciones, con los cupos del taller descontados de 500 a 470: la
concurrencia no generó duplicados ni descuadres.

## En el servidor de prueba (Azure, 05/12/2026)

La misma medición, con los mismos datos, se repitió en el servidor de prueba en la nube, con el sistema
funcionando en la misma máquina: Azure D2s_v3 (2 vCPU, que son un núcleo con dos hilos, y 8 GB de RAM) con disco SSD estándar.

| Operación | Solicitudes | Mediana (ms) | Percentil 95 (ms) | Máximo (ms) | Errores |
| --- | ---: | ---: | ---: | ---: | ---: |
| Escáner: registro completo (leer + confirmar), 3 operadores a la vez | 150 | 239 | 316 | 415 | 0 |
| Inscripción pública, 30 alumnos en el mismo instante | 30 | 1.221 | 2.128 | 2.210 | 0 |
| Pantalla Inicio, 5 usuarios a la vez | 30 | 745 | 1.181 | 1.284 | 0 |
| Pantalla Reportes, 5 usuarios a la vez | 30 | 873 | 1.088 | 1.169 | 0 |

Todo tardó entre 2 y 2,6 veces más que el 30/11, sin errores. Las razones: la máquina tiene un solo núcleo
físico, la compartían el sistema y la prueba, y el disco estándar es más lento al escribir. Las
inscripciones simultáneas son las que más suben porque cada una bloquea el cupo y escribe en disco, una tras
otra, para que los cupos nunca se descuadren. Para producción conviene una máquina con dos núcleos reales y
disco Premium. A esto se suma la red: desde Chile a Brasil cada solicitud agrega unos 60 ms.

## Cómo repetirla

**En un servidor donde el sistema ya corre con Docker** (lo más simple): el script `rendimiento_servidor.sh`
hace todo en una base aparte (`pp_perf`) y un contenedor temporal, y los borra al terminar. No toca la base
del sistema. Desde la raíz del repositorio:

```
bash src/punto_participa_project/docs/rendimiento/rendimiento_servidor.sh
```

Tarda de 3 a 5 minutos e imprime la tabla. El resultado queda en `~/rendimiento_<fecha>.json`.

**A mano**, en una base aparte:

1. Crear una base vacía, aplicar las migraciones y la tabla de caché, y cargar datos de volumen:
   `migrate`, `createcachetable`, `seed_data` y `perf_seed --prefijo PERF_ --alumnos 10000 --actividades 200`.
2. Correr `python manage.py shell < docs/rendimiento/preparar.py`. Los RUT que crea `perf_seed`
   (`PERF_100000-0`) no son válidos para el escáner: el script los cambia por RUT válidos, crea una actividad
   masiva en curso, un taller con 500 cupos y los usuarios `operador1`, `operador2` y `operador3` (rol
   Encargado de Registrar, clave `Clave.Perf.2026`), y guarda 300 RUT en `/tmp/ruts.txt` y los id de las dos
   actividades en `/tmp/ids.txt`. Se niega a correr si el nombre de la base no contiene `perf`.
3. Levantar el servidor con esa base (`gunicorn punto_participa.wsgi:application --workers 3`) y correr:

```
python3 medir.py http://127.0.0.1:8000 <id_masiva> <id_taller> /tmp/ruts.txt <clave_del_admin>
```

El script imprime, por operación, la cantidad de solicitudes, la mediana, el percentil 95, el máximo y los
errores.
