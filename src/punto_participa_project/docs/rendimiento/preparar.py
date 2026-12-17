# Prepara la base de rendimiento (pp_perf): RUT válidos, actividad masiva en curso, taller de 500 cupos y 3 operadores.
# Se corre con: python manage.py shell < docs/rendimiento/preparar.py   (solo sobre una base de prueba)
import os
from datetime import timedelta
from django.conf import settings

# Nunca sobre la base del sistema: crea usuarios y actividades de prueba
if 'perf' not in settings.DATABASES['default']['NAME'] and os.environ.get('PERF_CONFIRMO') != '1':
    raise SystemExit('Esta base no parece de prueba (su nombre no contiene "perf"). No se cambió nada.')
from django.contrib.auth.models import User
from django.utils import timezone
from gestion.models import Actividad, Alumno, Carrera, Jornada, Rol, UsuarioSistema

def dv(n):
    s, m = 0, 2
    for d in reversed(str(n)):
        s += int(d) * m
        m = 2 if m == 7 else m + 1
    r = 11 - s % 11
    return {11: '0', 10: 'K'}.get(r, str(r))

alumnos = list(Alumno.objects.filter(rut__startswith='PERF_').order_by('id'))
for i, a in enumerate(alumnos):
    n = 30000000 + i
    a.rut = f'{n}{dv(n)}'
Alumno.objects.bulk_update(alumnos, ['rut'], batch_size=1000)

carrera = Carrera.objects.get(nombre='PERF_Carrera Test')
jornada = Jornada.objects.get(nombre='PERF_Jornada Test')
admin = User.objects.get(username='admin')
ahora = timezone.now()
masiva = Actividad.objects.create(
    titulo='PERF Masiva en curso', descripcion='Prueba de rendimiento.', tipo='MASIVA', lugar='Prueba',
    fecha_inicio=ahora - timedelta(minutes=30), fecha_fin=ahora + timedelta(hours=3), estado='ACTIVA', creado_por=admin)
taller = Actividad.objects.create(
    titulo='PERF Taller 500 cupos', descripcion='Prueba de rendimiento.', tipo='TALLER', lugar='Prueba',
    cupos_totales=500, cupos_disponibles=500,
    fecha_inicio=ahora + timedelta(days=2), fecha_fin=ahora + timedelta(days=2, hours=2), estado='ACTIVA', creado_por=admin)
for act in (masiva, taller):
    act.carreras.add(carrera)
    act.jornadas.add(jornada)
    act.lista_sesiones()

rol = Rol.objects.get(nombre='Encargado de Registrar')
for k in (1, 2, 3):
    u = User.objects.create_user(f'operador{k}', password='Clave.Perf.2026')
    UsuarioSistema.objects.create(user=u, rol=rol, activo=True, must_change_password=False)

with open('/tmp/ruts.txt', 'w') as f:
    f.write('\n'.join(a.rut for a in alumnos[:300]) + '\n')
with open('/tmp/ids.txt', 'w') as f:
    f.write(f'{masiva.id} {taller.id}\n')
print(f'Alumnos: {Alumno.objects.count()} | masiva {masiva.id} | taller {taller.id}')
