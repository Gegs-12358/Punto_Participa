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

## Cómo repetirla

1. Crear una base vacía aparte, aplicar las migraciones y la tabla de caché, y cargar datos de volumen:
   `migrate`, `createcachetable`, `seed_data` y `perf_seed --alumnos 10000 --actividades 200`.
2. Crear una actividad masiva en curso, un taller con 500 cupos y los usuarios `operador1`, `operador2` y
   `operador3` con rol Encargado de Registrar y clave `Clave.Perf.2026`.
3. Guardar en un archivo 300 RUT de alumnos activos, uno por línea.
4. Levantar el servidor con esa base (`gunicorn punto_participa.wsgi:application --workers 3`) y correr:

```
python3 medir.py http://127.0.0.1:8000 <id_masiva> <id_taller> ruts.txt <clave_del_admin>
```

El script imprime, por operación, la cantidad de solicitudes, la mediana, el percentil 95, el máximo y los
errores.
