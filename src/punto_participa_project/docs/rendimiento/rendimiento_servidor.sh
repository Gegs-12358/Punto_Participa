#!/bin/bash
# Prueba de rendimiento en un servidor donde Punto Participa ya corre con Docker.
# Usa una base APARTE (pp_perf) y un contenedor web TEMPORAL, sin puertos abiertos hacia afuera.
# No toca la base del sistema. Al terminar, o si algo falla, borra el contenedor y la base pp_perf.
# Uso, en el servidor:  bash src/punto_participa_project/docs/rendimiento/rendimiento_servidor.sh
# El resultado queda en ~/rendimiento_<fecha>.json, fuera del repositorio.
set -e
cd "$(dirname "$0")/../../../../maquinasVirtuales"
test -f docker-compose.yml || { echo "ERROR: no encuentro maquinasVirtuales/docker-compose.yml"; exit 1; }
C=pp_perf_web
SALIDA=~/rendimiento_$(date +%Y-%m-%d).json

limpiar() {
  docker rm -f $C >/dev/null 2>&1 || true
  docker compose exec -T db sh -c 'psql -q -U "$POSTGRES_USER" -d postgres -c "DROP DATABASE IF EXISTS pp_perf WITH (FORCE)"' >/dev/null 2>&1 || true
}
trap 'echo "Limpiando (contenedor temporal y base pp_perf)..."; limpiar' EXIT
limpiar

echo "Servidor: $(nproc) vCPU, $(free -g | awk '/Mem:/{print $2}') GB de RAM"
echo "1/5 Creando la base aparte pp_perf..."
docker compose exec -T db sh -c 'psql -q -U "$POSTGRES_USER" -d postgres -c "CREATE DATABASE pp_perf"'

echo "2/5 Levantando un contenedor web temporal (Gunicorn, 3 procesos) con esa base..."
docker compose run -d --no-deps --name $C \
  -e DB_NAME=pp_perf -e SESSION_COOKIE_SECURE=False -e CSRF_COOKIE_SECURE=False \
  -e USAR_PROXY_HTTPS=False -e SECURE_HSTS_SECONDS=0 \
  -e EMAIL_BACKEND=django.core.mail.backends.console.EmailBackend web >/dev/null
for i in $(seq 1 90); do
  docker exec $C python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/login/')" >/dev/null 2>&1 && break
  sleep 2
done
docker exec $C sh -c 'test "$DB_NAME" = pp_perf' || { echo "ERROR: el contenedor no apunta a pp_perf. No se cargan datos."; exit 1; }

echo "3/5 Cargando datos de volumen (10.000 alumnos, 200 actividades, asistencias y auditoría)..."
docker exec $C python manage.py seed_data >/dev/null
docker exec $C python manage.py perf_seed --prefijo PERF_ --alumnos 10000 --actividades 200 --creator-username admin | tail -1
docker exec $C sh -c 'python manage.py shell < docs/rendimiento/preparar.py' | grep -v "objects imported" || true

echo "4/5 Midiendo (3 operadores en el escáner, 30 inscripciones a la vez, 5 usuarios navegando)..."
read M T < <(docker exec $C cat /tmp/ids.txt)
docker exec $C python docs/rendimiento/medir.py http://127.0.0.1:8000 $M $T /tmp/ruts.txt admin12345 > "$SALIDA"

echo "5/5 Resultado (milisegundos):"
python3 - "$SALIDA" <<'PY'
import json, sys
d = json.load(open(sys.argv[1]))
print(f"{'Operación':<48}{'n':>5}{'Mediana':>9}{'P95':>7}{'Máx':>7}{'Err':>5}")
for x in d:
    print(f"{x['nombre']:<48}{x['n']:>5}{x['mediana']:>9}{x['p95']:>7}{x['max']:>7}{x['errores']:>5}")
PY
echo "Resultado guardado en $SALIDA (fuera del repositorio)."
