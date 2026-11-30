"""
Prueba de rendimiento técnica de Punto Participa (sin operadores reales).

Mide el tiempo de respuesta del servidor (Gunicorn con 3 procesos, DEBUG=False) con una base de volumen:
- Escáner: 3 operadores registrando a la vez (lectura + confirmación).
- Inscripción pública: 30 alumnos inscribiéndose en el mismo taller al mismo tiempo.
- Pantallas de gestión: 5 usuarios navegando a la vez (Inicio, actividades, reportes, alumnos, auditoría, escáner).

Uso: python3 medir.py <url_base> <actividad_masiva_id> <taller_id> <archivo_ruts>
"""
import json
import statistics
import sys
import threading
import time

import requests

BASE, MASIVA, TALLER, RUTS = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
ruts = [l.strip() for l in open(RUTS) if l.strip()]
resultados = {}
candado = threading.Lock()


def anotar(nombre, segundos, ok):
    with candado:
        resultados.setdefault(nombre, {'t': [], 'errores': 0})
        resultados[nombre]['t'].append(segundos)
        if not ok:
            resultados[nombre]['errores'] += 1


def sesion(usuario, clave):
    s = requests.Session()
    s.get(f'{BASE}/login/')
    r = s.post(f'{BASE}/login/', data={'username': usuario, 'password': clave,
                                        'csrfmiddlewaretoken': s.cookies['csrftoken']},
               headers={'Referer': f'{BASE}/login/'}, allow_redirects=False)
    assert r.status_code == 302, (usuario, r.status_code)
    return s


def operador(n, mis_ruts):
    s = sesion(f'operador{n}', 'Clave.Perf.2026')
    s.post(f'{BASE}/escaneo/', data={'cambiar_actividad': '1', 'actividad_id': MASIVA,
                                     'csrfmiddlewaretoken': s.cookies['csrftoken']},
           headers={'X-Requested-With': 'XMLHttpRequest', 'Referer': f'{BASE}/escaneo/'})
    cab = {'X-Requested-With': 'XMLHttpRequest', 'X-CSRFToken': s.cookies['csrftoken'], 'Referer': f'{BASE}/escaneo/'}
    for rut in mis_ruts:
        t0 = time.perf_counter()
        r1 = s.post(f'{BASE}/escaneo/', data={'rut': rut}, headers=cab)
        t1 = time.perf_counter()
        ok1 = r1.status_code == 200 and r1.json().get('confirmar')
        anotar('Escáner: leer documento', t1 - t0, ok1)
        if ok1:
            r2 = s.post(f'{BASE}/escaneo/', data={'rut': rut, 'confirmar': 'true'}, headers=cab)
            t2 = time.perf_counter()
            anotar('Escáner: confirmar asistencia', t2 - t1, r2.status_code == 200 and r2.json().get('success'))
            anotar('Escáner: registro completo (leer + confirmar)', t2 - t0, r2.status_code == 200)
        time.sleep(0.6)   # una lectura cada ~0,7 s por operador, bajo el límite de 120 por minuto


def alumno(rut, barrera):
    s = requests.Session()
    s.get(f'{BASE}/taller/{TALLER}/')
    barrera.wait()
    t0 = time.perf_counter()
    r = s.post(f'{BASE}/taller/{TALLER}/', data={'rut': rut, 'acepta_politica': 'on',
                                                  'csrfmiddlewaretoken': s.cookies['csrftoken']},
               headers={'Referer': f'{BASE}/taller/{TALLER}/'})
    anotar('Inscripción pública (30 a la vez)', time.perf_counter() - t0, r.status_code == 200)


def navegante(s, rutas, vueltas):
    for _ in range(vueltas):
        for nombre, ruta in rutas:
            t0 = time.perf_counter()
            r = s.get(BASE + ruta)
            anotar(f'Pantalla: {nombre}', time.perf_counter() - t0, r.status_code == 200)


# 1. Escáner: 3 operadores, 50 lecturas cada uno
hilos = [threading.Thread(target=operador, args=(i + 1, ruts[i * 50:(i + 1) * 50])) for i in range(3)]
[h.start() for h in hilos]; [h.join() for h in hilos]

# 2. Inscripción: 30 alumnos al mismo tiempo en el mismo taller
barrera = threading.Barrier(30)
hilos = [threading.Thread(target=alumno, args=(rut, barrera)) for rut in ruts[200:230]]
[h.start() for h in hilos]; [h.join() for h in hilos]

# 3. Pantallas de gestión: 5 usuarios a la vez, 6 vueltas cada uno
admin = sesion('admin', sys.argv[5] if len(sys.argv) > 5 else 'admin123')
rutas = [('Inicio', '/'), ('Actividades', '/actividades/'), ('Reportes', '/reportes/'),
         ('Alumnos', '/alumnos/'), ('Auditoría', '/auditoria/'), ('Escáner', '/escaneo/')]
hilos = [threading.Thread(target=navegante, args=(admin, rutas, 6)) for _ in range(5)]
[h.start() for h in hilos]; [h.join() for h in hilos]


def pct(datos, q):
    datos = sorted(datos)
    return datos[min(len(datos) - 1, int(round(q * (len(datos) - 1))))]


salida = []
for nombre, d in resultados.items():
    t = [x * 1000 for x in d['t']]
    salida.append({'nombre': nombre, 'n': len(t), 'mediana': round(statistics.median(t)),
                   'p95': round(pct(t, 0.95)), 'max': round(max(t)), 'errores': d['errores']})
print(json.dumps(salida, ensure_ascii=False, indent=1))
