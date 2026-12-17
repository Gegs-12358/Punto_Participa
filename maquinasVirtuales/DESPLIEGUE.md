# Instalación en un servidor

Pasos para instalar Punto Participa en un servidor Linux con HTTPS y envío real de correos. Se probaron en
diciembre de 2026 en un servidor de prueba en Azure (Ubuntu 24.04, 2 vCPU y 8 GB de RAM). La instalación en
local, para desarrollo, está en el [README](../README.md#5-cómo-ejecutar-el-proyecto-localmente).

> **Antes de empezar.** En un servidor público nunca se corre `seed_data` ni `perf_seed`: crean usuarios con
> contraseñas conocidas. Las claves del `.env` se generan nuevas en el servidor y nunca se copian desde un
> computador de desarrollo, ni se pegan en un chat o en un correo.

## 1. Lo que se necesita

- Un servidor con Ubuntu 24.04 o similar, con al menos 2 núcleos y 4 GB de RAM. Para producción, conviene un
  disco SSD rápido (ver `src/punto_participa_project/docs/rendimiento/LEEME.md`).
- Abiertos hacia internet solo los puertos 22 (SSH), 80 y 443. El 8000 de la aplicación queda cerrado: lo
  atiende Caddy desde el mismo servidor.
- Un nombre de dominio que apunte a la IP del servidor, por ejemplo `participa.ejemplo.cl`. Para una prueba
  sirve el nombre DNS que da el proveedor de nube, o `<ip-con-guiones>.sslip.io`.
- Una cuenta de correo para enviar las invitaciones, con acceso SMTP (en Gmail, una clave de aplicación).

En los comandos, `DOMINIO` es ese nombre. Todo se corre en el servidor, conectado por SSH.

## 2. Docker y la hora local

```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
sudo timedatectl set-timezone America/Santiago
```

Hay que salir y volver a entrar por SSH para usar Docker sin `sudo`. La zona horaria importa: el sistema abre
y cierra el registro de asistencia según la hora local.

## 3. El código

```bash
git clone https://github.com/Gegs-12358/Punto_Participa.git
cd Punto_Participa/maquinasVirtuales
```

## 4. El archivo `.env`

Este bloque crea el `.env` a partir de `env.example`, con una `SECRET_KEY` y una clave de base de datos nuevas
y aleatorias que no se muestran en pantalla. Cambia `DOMINIO` en la primera línea antes de pegarlo:

```bash
DOM=DOMINIO && \
SK=$(python3 -c "import secrets,string;a=string.ascii_letters+string.digits;print(''.join(secrets.choice(a) for _ in range(64)))") && \
PW=$(python3 -c "import secrets,string;a=string.ascii_letters+string.digits;print(''.join(secrets.choice(a) for _ in range(32)))") && \
sed -e "s|^SECRET_KEY=.*|SECRET_KEY=$SK|" \
    -e "s|^DB_PASSWORD=.*|DB_PASSWORD=$PW|" \
    -e "s|^SITE_URL=.*|SITE_URL=https://$DOM|" \
    -e "s|^ALLOWED_HOSTS=.*|ALLOWED_HOSTS=$DOM,localhost,127.0.0.1|" \
    -e "s|^# CSRF_TRUSTED_ORIGINS=.*|CSRF_TRUSTED_ORIGINS=https://$DOM|" \
    -e "s|^# SESSION_COOKIE_SECURE=.*|SESSION_COOKIE_SECURE=True|" \
    -e "s|^# CSRF_COOKIE_SECURE=.*|CSRF_COOKIE_SECURE=True|" \
    -e "s|^# SECURE_HSTS_SECONDS=.*|SECURE_HSTS_SECONDS=31536000|" \
    -e "s|^# USAR_PROXY_HTTPS=.*|USAR_PROXY_HTTPS=True|" \
    env.example > .env && \
unset SK PW && chmod 600 .env && mkdir -p respaldos && \
grep -vE "^#|^$|SECRET_KEY|PASSWORD" .env
```

Al final muestra el `.env` sin las claves, para revisarlo. `RESPALDO_UID` y `RESPALDO_GID` deben coincidir con
`id -u` e `id -g` del usuario del servidor (normalmente 1000).

`USAR_PROXY_HTTPS=True` hace que Django confíe en el HTTPS de Caddy y tome la IP real de cada visitante, que
usan la auditoría y el límite de intentos del inicio de sesión. Sin esa línea, todos los visitantes llegarían
con la IP del proxy y compartirían un solo límite.

**Correo.** Este bloque pide la cuenta y su clave en la terminal; la clave no se ve al escribirla:

```bash
read -p "Correo que envía: " GM && \
read -s -p "Clave de aplicación (no se verá): " GP && echo && \
GP=$(echo "$GP" | tr -d ' ') && \
sed -i -e "s|^EMAIL_HOST_USER=.*|EMAIL_HOST_USER=$GM|" \
       -e "s|^EMAIL_HOST_PASSWORD=.*|EMAIL_HOST_PASSWORD=$GP|" \
       -e "s|^# EMAIL_BACKEND=.*|EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend|" \
       -e "s|^# DEFAULT_FROM_EMAIL=.*|DEFAULT_FROM_EMAIL=Punto Participa <$GM>|" .env && \
unset GP && grep -E "^EMAIL_BACKEND|^EMAIL_HOST_USER|^DEFAULT_FROM" .env
```

Para producción, lo indicado es una cuenta institucional: desde una cuenta Gmail hacia un dominio nuevo,
algunas invitaciones cayeron en spam durante las pruebas.

## 5. Levantar el sistema

```bash
docker compose up -d --build && sleep 20 && docker compose ps
```

Tienen que quedar arriba los 4 servicios: `db` (healthy), `web`, `tareas` y `respaldo`.

## 6. HTTPS con Caddy

Caddy recibe las visitas en los puertos 80 y 443, obtiene y renueva solo el certificado de Let's Encrypt y se
las pasa a la aplicación. El bloque `header` agrega `Permissions-Policy` y quita el encabezado `Server`.

```bash
sudo apt-get install -y -qq debian-keyring debian-archive-keyring apt-transport-https curl && \
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg && \
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list >/dev/null && \
sudo apt-get update -qq && sudo apt-get install -y -qq caddy && \
printf '%s {\n\theader {\n\t\tPermissions-Policy "camera=(), microphone=(), geolocation=(), payment=(), usb=()"\n\t\t-Server\n\t}\n\treverse_proxy localhost:8000\n}\n' DOMINIO | sudo tee /etc/caddy/Caddyfile && \
sudo caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile && \
sudo systemctl reload caddy && sleep 15 && curl -sI https://DOMINIO/login/ | head -1
```

La última línea debe responder `HTTP/2 200`. Si da un error de certificado, se espera medio minuto y se repite
solo el `curl`. Con esta configuración, el sitio obtuvo nota B en Mozilla Observatory: solo faltó la política
de contenido (CSP), anotada como pendiente en `docs/CAMBIOS.md`.

## 7. Catálogos y primer administrador

Las migraciones crean las escuelas y los lugares, pero no los roles, las jornadas ni las carreras. Este bloque
los crea sin agregar usuarios ni datos inventados:

```bash
docker compose exec -T web python manage.py shell -c '
from gestion.models import Rol, Jornada, Carrera, Escuela
from gestion.management.commands.seed_data import ROLES, JORNADAS, CARRERAS_POR_ESCUELA
for n in ROLES: Rol.objects.get_or_create(nombre=n)
for n in JORNADAS: Jornada.objects.get_or_create(nombre=n)
for e, ns in CARRERAS_POR_ESCUELA.items():
    Escuela.objects.get_or_create(nombre=e)
    for n in ns: Carrera.objects.get_or_create(nombre=n, defaults={"escuela": e})
print("Roles:", Rol.objects.count(), "| Jornadas:", Jornada.objects.count(), "| Carreras:", Carrera.objects.count())
' | grep -v "objects imported"
```

Las carreras se revisan y completan después en **Catálogos**. El primer administrador se crea así; pide los
datos en la terminal y la contraseña no se ve. El usuario es lo que va antes de la @ del correo:

```bash
docker compose exec web python manage.py shell -c '
import getpass
from django.contrib.auth.models import User
from gestion.models import Rol, UsuarioSistema
correo = input("Correo del administrador: ").strip().lower()
nombre = input("Nombre: ").strip()
apellido = input("Apellido: ").strip()
clave = getpass.getpass("Contraseña (larga, no se ve): ")
u = User.objects.create_user(correo.split("@")[0], email=correo, password=clave, first_name=nombre, last_name=apellido)
UsuarioSistema.objects.create(user=u, rol=Rol.objects.get(nombre="Administrador"), must_change_password=False)
print("Administrador creado:", u.username)
'
```

Con esa cuenta se entra al sistema, se crean los demás usuarios en **Usuarios** (uno a uno o con carga
masiva; cada uno recibe un correo para crear su contraseña) y se carga la nómina en **Alumnos → Importar
nómina**.

## 8. Comprobar

- Enviar un correo de prueba: `docker compose exec web python manage.py sendtestemail tu_correo@dominio.cl`.
- Respaldar y probar la recuperación:
  `docker compose exec respaldo sh /scripts/respaldar.sh && docker compose exec respaldo sh /scripts/verificar.sh`.
  Debe terminar con *RESPALDO RECUPERABLE*.
- Revisar la retención sin borrar nada: `docker compose exec web python manage.py retencion --simular`.

Los respaldos quedan en `respaldos/`, dentro del mismo servidor. Para que sirvan si el servidor se pierde,
hay que copiarlos además a otro lugar, con acceso restringido porque contienen datos personales. Esa ubicación
la define quien administre el servidor (ver `respaldo/LEEME.md`).

## 9. Actualizar

```bash
cd ~/Punto_Participa && git pull && cd maquinasVirtuales && docker compose up -d --build
```

Al arrancar, el contenedor aplica solo las migraciones nuevas. El `.env` y los datos no se tocan.

## 10. Problemas encontrados en las pruebas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| La auditoría muestra la misma IP para todos (por ejemplo `172.18.0.1`) | Falta `USAR_PROXY_HTTPS=True` en el `.env` | Agregarla y `docker compose up -d --force-recreate web tareas` |
| Al iniciar sesión aparece *"No tienes acceso a esta página"* | Se superaron 5 intentos en 15 minutos | Esperar 15 minutos. Para liberar ya: `docker compose exec -T web python manage.py shell -c "from django.core.cache import cache; cache.clear()"` |
| El botón *Inscribirme* no responde en el iPhone | El correo cayó en spam y Gmail desactiva sus enlaces | Marcar *No es spam*, o usar el enlace de texto del correo. Con una cuenta institucional pasa menos |
| `web` no arranca: *port is already allocated* | Otro contenedor usa el puerto 8000 | `docker ps` para verlo; apagar el otro y `docker compose up -d --force-recreate web` |
| Los cambios del `.env` no se aplican | Un `restart` no relee el `.env` | `docker compose up -d --force-recreate web tareas` |
