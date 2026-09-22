# Desplegar el backend

Cómo se pone en producción el backend de la Datathon y cómo se mantiene. Está escrito
para alguien que no ha desplegado nunca nada: sigue los pasos en orden.

## Qué hay y por qué

```
navegador ──► www.datathon.cat  (Cloudflare Pages: la web, ficheros estáticos)
    │
    └──────► api.datathon.cat  (Cloudflare) ──túnel──► VPS: cloudflared ──► pocketbase
                                                                   │
                                                             ./pb_data (SQLite + ficheros)
                                                                   │
                                                  copia cada noche ──► Cloudflare R2
```

- **La web** ya está en Cloudflare Pages y no cambia de sitio. Es un build estático: en
  producción no se ejecuta código nuestro.
- **El backend** es PocketBase (nuestro binario de Go). Guarda todo en una base de datos
  SQLite dentro de `pb_data/`, así que necesita una máquina que esté siempre encendida y
  tenga disco: un VPS.
- **cloudflared** abre una conexión *saliente* del VPS a Cloudflare, y Cloudflare publica
  `api.datathon.cat` a través de ella. Así el servidor no abre puertos a internet, no
  tiene que gestionar certificados HTTPS y su IP no aparece en ningún sitio.
- **Las copias**: PocketBase hace cada noche un zip consistente de `pb_data` y lo sube a
  un bucket de Cloudflare R2.

Todo lo que el servidor necesita saber (contraseñas, claves, correo) está en un único
fichero, `deploy/.env`, que no se sube nunca a git.

## 1. El servidor (una vez)

1. Crea una cuenta en [Hetzner Cloud](https://console.hetzner.cloud). Pide tarjeta.
2. En tu ordenador, si no tienes clave SSH: `ssh-keygen -t ed25519`. Copia el contenido de
   `~/.ssh/id_ed25519.pub`.
3. *New project* → *Add server*:
   - **Location**: una de la UE (Falkenstein, Nuremberg o Helsinki).
   - **Image**: Ubuntu 24.04.
   - **Type**: CX22 (2 vCPU, 4 GB; unos 4–5 €/mes).
   - **SSH key**: pega la clave del paso 2.
   - **Firewall**: crea uno con una sola regla de entrada, TCP 22 (SSH). Nada más: el
     túnel no necesita puertos abiertos.
4. Entra: `ssh root@<ip del servidor>`.
5. Instala Docker y actualiza el sistema:

   ```bash
   apt update && apt -y upgrade
   curl -fsSL https://get.docker.com | sh
   ```

6. Descarga el código:

   ```bash
   git clone https://github.com/data-students/web-datathon.git /opt/datathon
   cd /opt/datathon
   ```

   Si el repositorio es privado, GitHub pedirá credenciales. Usa un *fine-grained token* de
   solo lectura sobre este repo como contraseña.

## 2. El túnel (una vez)

En Cloudflare → **Zero Trust** → **Networks** → **Tunnels**:

1. *Create a tunnel* → tipo **Cloudflared** → nombre `datathon-api`.
2. En la pantalla de instalación aparece un comando con `--token eyJ...`. Copia **solo el
   token**: va en `TUNNEL_TOKEN`. No ejecutes el comando; cloudflared ya va dentro de
   `compose.yaml`.
3. *Public hostname*: subdomain `api`, domain `datathon.cat`, service **HTTP**,
   URL `pocketbase:8090`. Cloudflare crea el registro DNS solo.

## 3. Las copias en R2 (una vez)

En Cloudflare → **R2**:

1. *Create bucket* → nombre `datathon-backups` → **Jurisdiction: EU**.
2. *Manage API tokens* → *Create API token* → permiso **Object Read & Write**, limitado
   a ese bucket. Al crearlo te da *Access Key ID*, *Secret Access Key* y el *endpoint*
   (`https://<id>.eu.r2.cloudflarestorage.com`). Van en `PB_BACKUPS_S3_*`. El secret
   solo se muestra una vez.

## 4. Login con Google y GitHub (una vez)

La URL de redirección es la misma para los dos: `https://api.datathon.cat/api/oauth2-redirect`.

**Google** — [console.cloud.google.com](https://console.cloud.google.com):

1. Crea un proyecto "Datathon FME".
2. **Google Auth Platform** → *Get started*: nombre de la app "Datathon FME", email de
   soporte, audiencia **External**, email de contacto.
3. *Branding*: dominio autorizado `datathon.cat`, y enlaces a
   `https://www.datathon.cat/privacitat` y `/condicions`. **No subas logo**: con logo,
   Google exige una verificación que tarda días.
4. *Data access*: solo `openid`, `.../auth/userinfo.email` y `.../auth/userinfo.profile`.
   No son sensibles, así que no hace falta revisión.
5. *Audience* → **Publish app** → *In production*. Si se queda en *Testing*, solo pueden
   entrar las cuentas que añadas a mano.
6. *Clients* → *Create client* → **Web application** → *Authorized redirect URIs*: la URL
   de arriba. Copia el ID y el secret en `OAUTH_GOOGLE_*`.

**GitHub** — en la organización `data-students` → *Settings* → *Developer settings* →
**OAuth Apps** → *New OAuth App*:

- Homepage URL: `https://www.datathon.cat`
- Authorization callback URL: la URL de arriba
- Genera un *client secret* y copia los dos valores en `OAUTH_GITHUB_*`.

## 5. El correo (una vez, lo hace quien administra Google Workspace de aed.cat)

1. **La cuenta que envía** tiene que ser un usuario de verdad, no un grupo. Por ejemplo,
   `registrations.datathon@aed.cat`.
2. En esa cuenta, activa la **verificación en dos pasos** y crea una **contraseña de
   aplicación** (myaccount.google.com → Seguridad → Contraseñas de aplicaciones). Va en
   `SMTP_PASSWORD`. Si la opción no aparece, el administrador la tiene bloqueada en la
   consola de Workspace.

   Google la enseña en cuatro grupos de cuatro — `abcd efgh ijkl mnop` — para que se pueda
   leer. **Los tres espacios no forman parte de ella**: la contraseña son 16 caracteres.
   Con los espacios, Gmail rechaza la autenticación sin decir por qué.

3. **El puerto es el 587, no el 465.** Hetzner Cloud descarta las conexiones salientes al
   465 en una cuenta nueva, y las descarta en silencio, así que PocketBase no recibe un
   rechazo: se queda esperando y acaba fallando tras un buen rato. El 587 está abierto.
   Compruébalo desde el servidor antes de pelearte con nada más:

   ```bash
   timeout 8 bash -c 'cat < /dev/null > /dev/tcp/smtp.gmail.com/465' && echo abierto || echo bloqueado
   timeout 8 bash -c 'cat < /dev/null > /dev/tcp/smtp.gmail.com/587' && echo abierto || echo bloqueado
   ```

   `SMTP_TLS` elige **cómo** se cifra, no si se cifra: `false` es STARTTLS, que es lo que
   habla el 587. Dejarlo en `true` contra el 587 cuelga la conexión igualmente.
4. **Que no acabe en spam.** En Cloudflare → `aed.cat` → DNS:
   - **SPF**: sustituye el TXT de `aed.cat` que empieza por `v=spf1` por
     `v=spf1 include:_spf.google.com include:_spf.mx.cloudflare.net include:resend.com ~all`.
     El actual tiene `~all` a mitad del registro (todo lo que va detrás se ignora) y no
     incluye Google.
   - **DKIM**: consola de Workspace → Apps → Gmail → *Authenticate email* → *Generate new
     record*. Añade el TXT `google._domainkey` que te da en Cloudflare y pulsa *Start
     authentication*.
   - **DMARC**: TXT `_dmarc` con `v=DMARC1; p=none; rua=mailto:hola@aed.cat`.

Google limita el envío a unos 2.000 correos al día por cuenta, que da de sobra.

## 6. Arrancar

```bash
cd /opt/datathon
cp deploy/.env.example deploy/.env
nano deploy/.env                # rellena todo lo que está en blanco
docker compose -f deploy/compose.yaml up -d --build
docker compose -f deploy/compose.yaml logs -f pocketbase
```

En el log tienen que salir líneas `bootstrap:` confirmando el SMTP, los backups, el
superusuario, el staff y los proveedores OAuth2. Si falta alguna, la variable
correspondiente está vacía. Sal del log con Ctrl+C: el servidor sigue en marcha.

**Comprobaciones:**

```bash
curl https://api.datathon.cat/api/health                   # {"message":"API is healthy."...}
curl -sI -H "Origin: https://www.datathon.cat" https://api.datathon.cat/api/health | grep -i access-control-allow-origin
curl -sI -H "Origin: https://example.com"     https://api.datathon.cat/api/health | grep -i access-control-allow-origin  # no debe salir nada
```

Después, en `https://api.datathon.cat/_/`, entra con el superusuario y:

- *Settings → Mail settings → Send test email* a tu correo. Mira si llega a la bandeja de
  entrada o a spam.
- *Settings → Backups → Initialize new backup*, y comprueba que el zip aparece en el
  bucket de R2.
- (Recomendado) *Collections → _superusers → Options → Multi-factor authentication*, para
  que el panel pida también un código por correo.

## 7. La web

En Cloudflare → **Workers & Pages** → el proyecto → *Settings* → *Variables and Secrets*.
Primero en **Preview**:

| Variable                   | Valor                      |
| -------------------------- | -------------------------- |
| `PUBLIC_REGISTRATION_OPEN` | `true`                     |
| `PUBLIC_POCKETBASE_URL`    | `https://api.datathon.cat` |
| `PUBLIC_APP_URL`           | `https://www.datathon.cat` |

Cualquier push a una rama que no sea `main` genera un preview
(`<rama>.<proyecto>.pages.dev`) con esas variables. Prueba ahí el recorrido completo. El
día de la apertura, pon las mismas en **Production** y mergea a `main`.

Las variables se leen **al hacer el build**. Si cambias una, hay que redesplegar
(*Deployments* → el último → *Retry deployment*).

**Antes de abrir:** borra en el panel (*Collections → users*) las cuentas de prueba que
hayas creado desde el preview. Al borrar un usuario se borran también su perfil y sus
equipos.

## Actualizar

```bash
cd /opt/datathon
git pull
docker compose -f deploy/compose.yaml up -d --build
```

Las migraciones nuevas se aplican solas al arrancar. PocketBase se reinicia en unos
segundos; la web muestra un error mientras tanto, pero no se pierde nada.

Para actualizar cloudflared: `docker compose -f deploy/compose.yaml pull cloudflared`, y
después el `up -d` de arriba.

## Copias de seguridad

- **Automáticas**: cada noche a las 03:00 UTC. Se guardan las 14 últimas en R2.
- **Manual**, antes de cualquier cambio arriesgado: panel → *Settings → Backups →
  Initialize new backup*.
- **Restaurar en el servidor**:

  ```bash
  cd /opt/datathon
  docker compose -f deploy/compose.yaml stop pocketbase
  mv deploy/pb_data deploy/pb_data.antes-de-restaurar
  mkdir deploy/pb_data && unzip <backup>.zip -d deploy/pb_data
  docker compose -f deploy/compose.yaml up -d
  ```

  También se puede restaurar desde el panel (*Backups* → el zip → *Restore*).

**Ensáyalo una vez antes de abrir**: descarga un zip de R2 a tu ordenador y arráncalo en
local (`cd backend && JWT_SECRET=x go run main.go serve --dir=<carpeta descomprimida>`).
Una copia que nunca se ha restaurado no se sabe si funciona.

## Si algo va mal: cerrar las inscripciones

De más rápido a más drástico:

1. **Cerrar solo las altas nuevas (1 minuto, sin tocar la web).** Panel → *Collections →
   users* → ⚙ → *API Rules* → *Create rule* → pulsa el candado (solo superusuarios) →
   *Save*. Nadie nuevo puede registrarse; quien ya tiene cuenta sigue entrando y editando
   su formulario. Para reabrir, vuelve a poner la regla `@request.context = "oauth2"`.
2. **Volver a la web cerrada (segundos).** Pages → *Deployments* → el último deploy que se
   hizo con las inscripciones cerradas → ⋯ → *Rollback to this deployment*. Para que dure,
   pon `PUBLIC_REGISTRATION_OPEN=false` en Production; así el próximo build no las vuelve a
   abrir.
3. **Parar el backend.** `docker compose -f deploy/compose.yaml stop pocketbase`. El login
   dice que el servicio no está disponible y los datos no se tocan. `up -d` lo vuelve a
   levantar.

## Problemas típicos

- **El login con Google/GitHub no termina.** El popup necesita que el navegador mantenga
  abierta una conexión en tiempo real con el backend. Mira
  `docker compose -f deploy/compose.yaml logs pocketbase` y comprueba que la URL de
  redirección registrada en el proveedor es exactamente la de arriba.
- **"Too many requests" al iniciar sesión.** Mucha gente detrás de la misma IP (eduroam, la
  wifi de la facultad). Panel → *Settings → Application → Rate limiting* → sube la regla `*:auth`.
- **Los correos no llegan.** Prueba con *Send test email* y fíjate en **cuánto tarda en
  fallar**, que es lo que distingue las dos causas. Si falla al instante, es la contraseña
  (¿16 caracteres, sin los espacios de Google?). Si tarda y luego muere, no hay conexión:
  comprueba que `SMTP_PORT=587` y `SMTP_TLS=false`, porque Hetzner descarta el 465 en
  silencio. En el log cada fallo sale como `Failed to send ...`. Si llegan pero a spam,
  revisa el paso 5.4.
- **Error de CORS en la consola del navegador.** El origen de la web no está en
  `PB_ORIGINS`. Añádelo y ejecuta `up -d`.
