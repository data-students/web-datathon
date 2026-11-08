# Activities & Tickets · Data Missions, turnos de VR y presentaciones

Rama `feature/activities-tickets` · 2026-10-23 (revisado contra el código el 2026-10-23, noche).

Es el "README de la rama" (en las notas y prompts, `README_RAMA`). Lo que no se ha podido verificar en el código va marcado **A COMPROBAR**.

Este documento cuenta tres cosas:
1. qué añade la rama;
2. cómo probarla en local sin tocar nada real;
3. cómo llevarla a producción, migración incluida.

Es autosuficiente: el resto de notas de `docs/` se quedan en local (`.gitignore`).

**Regla de oro: todo lo nuevo va apagado por defecto.** Subir el código no enciende nada. Lo único que cambia sin interruptor es el QR (§1.3 y §3).

---

## 0. Estado y quién hace qué

> **Estado: LISTA PARA REVISIÓN. Todavía NO para producción.**
> Esta rama se sube para que alguien la audite. **No sigas la sección 5 (producción) hasta que se cumplan todas las condiciones de §0.2 y Lucía dé el visto bueno por escrito.**

### 0.1 Quién hace qué

| Paso | Quién | Qué | Dónde |
|---|---|---|---|
| 1 | Lucía | Pruebas automáticas y a mano en local | §4 |
| 2 | Lucía | Push de la rama (crea una preview, no toca producción) | §5.1, paso 1 |
| 3 | Revisor/a | Revisar el código (sobre todo las migraciones y `backend/extensions/tickets*.go` y `missions*.go`) y repetir las pruebas de §4.2 en su máquina | §4 |
| 4 | Revisor/a | Si todo está bien: llevar la rama a `dev` y mirar la preview de `dev` **con los 4 interruptores de la web apagados** en Cloudflare *Preview* (§0.3). La preview usa la BD de producción: no escribir nada | §5.1, paso 2 |
| 5 | Admin del VPS | Copia, ensayo y migración, **solo después de §0.2** | §5.3 |
| 6 | Admin del VPS + Lucía | `dev` → `main` y backend actualizado a la vez. **Los 9 interruptores apagados**: los 4 de la web sin poner (o `false`) en Cloudflare *Production*, y los 5 del backend sin poner (o `false`) en `deploy/.env` (§0.3) | §5.1, paso 3, y §5.4 |
| 7 | Lucía + Admin del VPS | Cargar datos y encender **uno a uno, en el orden de §0.3** | §5.5 y §5.6 |

Si en el paso 3 o 4 algo falla, se para ahí. La rama vuelve a Lucía y producción no se toca.

### 0.2 Condiciones antes de migrar o tocar `main`
- [ ] Revisión del código hecha y pruebas de §4.2 en verde en la máquina de quien revisa.
- [ ] Credenciales pendientes de rotar, rotadas (pregunta a Lucía cuáles).
- [ ] Texto legal de privacidad de Data Missions y turnos aprobado y publicado.
- [ ] Límites por IP de PocketBase revisados para la wifi del recinto (§5.6).
- [ ] Copia de seguridad hecha y ensayo de §5.3 con resultado "IGUALES".
- [ ] Alguien con SSH al VPS disponible para actualizar el backend **en el mismo momento** que se lleva a `main` (§3).
- [ ] Visto bueno de Lucía por escrito.

`PITCH_ROUNDS_ENABLED` (rondas de side challenge) necesita la migración `1790001500`, que va en el mismo paquete. Se enciende solo si el domingo hay rondas side, y en el orden de §0.3.

### 0.3 Los interruptores: cuáles son, quién los toca y en qué orden

Son 9 y todos empiezan **apagados**. Apagado = la variable no está puesta o vale `false` (o, en `DISCORD_WEBHOOK_URL`, está vacía).
- En la web, solo cuentan los valores exactos `true` y `mock` (`site.ts`); cualquier otro valor es apagado.
- En el backend, encienden `true`, `1`, `yes` y `on` (`EnvBool`, `backend/extensions/env.go`); cualquier otro valor es apagado.
- **Web (4)**: `PUBLIC_SCHEDULE_ENABLED`, `PUBLIC_MISSIONS_ENABLED`, `PUBLIC_TICKETS_ENABLED`, `PUBLIC_PITCH_ROUNDS_ENABLED`.
- **Backend (5)**: `TICKETS_ENABLED`, `TICKETS_NOTIFY_ENABLED`, `MISSIONS_NOTIFY_ENABLED`, `PITCH_ROUNDS_ENABLED`, `DISCORD_WEBHOOK_URL`.
- Además, dos modos de prueba que acompañan a los avisos: `TICKETS_NOTIFY_DRY_RUN` y `MISSIONS_NOTIFY_DRY_RUN`. Encendidos, los avisos solo se escriben en el log.

**Dónde se tocan:**
- **Los 4 de la web** (`PUBLIC_*`): Cloudflare → *Workers & Pages* → el proyecto → *Settings* → *Variables and Secrets*, en **Production** (www.datathon.cat) o **Preview** (`*.pages.dev`). Se leen al compilar: después de cambiar uno, hay que redesplegar (*Deployments* → el último → *Retry deployment*).
- **Los 5 del backend**: el archivo `deploy/.env` del VPS. Después de cambiar uno, en `/opt/datathon`: `docker compose -f deploy/compose.yaml up -d` (unos segundos sin servicio).

**Orden para encender** (para apagar, al revés):

| Orden | Interruptor | Lado | Qué enciende | Quién | Cuándo | Para apagarlo |
|---|---|---|---|---|---|---|
| 1 | `PUBLIC_SCHEDULE_ENABLED=true` | web | Programa del domingo en la landing | Lucía (Cloudflare) | Cuando las horas estén cerradas | Quitarla + redeploy |
| 2 | `TICKETS_ENABLED=true` | backend | Rutas de VR y presentaciones (sin él no existe ninguna) | Admin VPS | Día antes, **antes** que el 4 | Quitarla + `up -d` (los datos se quedan) |
| 3 | `PUBLIC_MISSIONS_ENABLED=true` | web | Pestaña y pantallas de staff de Data Missions | Lucía (Cloudflare) | Día antes, con el texto legal publicado | Quitarla + redeploy |
| 4 | `PUBLIC_TICKETS_ENABLED=true` | web | Pantallas de VR y la tarjeta de presentación | Lucía (Cloudflare) | Día antes, **después** del 2 | Quitarla + redeploy |
| 5 | `TICKETS_NOTIFY_ENABLED=true` con `TICKETS_NOTIFY_DRY_RUN=true` | backend | Correos de presentaciones, primero solo al log | Admin VPS | Día antes | Quitarlas + `up -d` |
| 6 | Quitar `TICKETS_NOTIFY_DRY_RUN` | backend | Los correos salen de verdad | Admin VPS, con el visto bueno de Lucía tras mirar el log | Antes de publicar el orden el domingo | Volver a ponerla o quitar la 5 |
| — | `MISSIONS_NOTIFY_ENABLED` (+ `MISSIONS_NOTIFY_DRY_RUN`) | backend | Recordatorios de misiones por correo | Admin VPS | **Opcional**, el mismo proceso que el 5 y el 6 | Quitarla + `up -d` |
| 7 | `PITCH_ROUNDS_ENABLED=true` | backend | El ticket pregunta por la side challenge y el jurado de sponsors; segundos turnos (aulas 4 y 5, subidas de la AED) | Admin VPS | **Solo si hay rondas side**: domingo antes de las 9:00, cuando se abre el ticket. Con la migración `1790001500` aplicada | Quitarla + `up -d`. Las respuestas ya guardadas se quedan en sus filas |
| — | `PUBLIC_PITCH_ROUNDS_ENABLED` | web | Solo cambia los datos inventados (`mock`) | — | **Nunca en producción** | — |

**Prohibido**:
- poner `true` en las variables de **Preview**: escribiría en la BD de producción desde una URL pública. Como mucho, `mock`;
- poner `DISCORD_WEBHOOK_URL` sin haberlo decidido: con `MISSIONS_NOTIFY_ENABLED` encendido, publica un mensaje por cada misión en el canal (sin él, la URL no se lee).

Cómo comprobar que están apagados:
- **Web**: en Cloudflare, ninguna de las 4 aparece (o vale `false`) en Production ni en Preview.
- **Backend**: en el VPS, ejecuta lo de abajo. Debe salir vacío o con `=false`. Y al arrancar, el log dice `tickets: off` y `missions: reminders off`.

  ```bash
  grep -E 'TICKETS_|MISSIONS_NOTIFY|PITCH_ROUNDS|DISCORD' deploy/.env
  ```

---

## 1. Qué añade

### 1.1 Data Missions, el juego de actividades del fin de semana
- **Participante** (`/data-missions`):
  - mapa del Eixample con 11 misiones, progreso y detalle;
  - cada misión se abre **a su hora para todo el mundo**, sin depender de las anteriores;
  - estados: no disponible (por hora), disponible y completada (verde, con icono y texto);
  - sin plaza confirmada, la página sale con candado.
- **Premios por nivel**:
  - 4 misiones = Data Explorer, 7 = Data Runner, 10 = Data Master;
  - un premio por persona, el del nivel alcanzado, en el puesto de premios, que abre con la ceremonia;
  - hace falta haber ido **al menos a una de las tres xerrades** (se comprueba por escaneo). El aviso es fijo en la web y en el correo.
- **Staff**:
  - `/admin/missions`: horas, pausas, puesto de premios y vista general;
  - `/admin/missions/scan`: escáner por misión. Una visita por persona y misión; sale el nombre.

### 1.2 Turnos de VR (sábado 16:30–19:00)
- Cada persona **elige hora** en una tabla de plazas libres, o "Dona'm la primera lliure". Puede cambiar hasta que empiece su franja.
- 16 plazas por franja de 15 min. El QR vale desde 2 min antes hasta 5 min después; si no se usa, cuenta como no-show.
- Staff (`/admin/tickets`):
  - dibujar franjas, cerrar la cola, "Running late";
  - cambios por persona, con motivo **opcional** ("Motiu (opcional però recomanat)"): quién, cuándo y qué quedan en el log siempre. Si se deja vacío, el log guarda `(sense motiu)`;
  - "Draw the slots" está abajo, en el bloque de tareas poco frecuentes. **A COMPROBAR** con Lucía: el cambio "botón arriba" que se hizo (`a864d91`) es el de "Draw the order" en presentaciones (§1.4), no este;
  - todo queda en el log (`/admin/tickets/log`).
- Puntuación VR (`/admin/tickets/scores`): **solo con datos de prueba**. Su backend necesita colecciones que todavía no están aprobadas.

### 1.3 QR personal
- `/qr` enseña **el mismo código todo el fin de semana**, firmado por el servidor y sin caducidad.
- Sirve para la puerta, las misiones, la VR y el jurado.
- Lo que lo protege, en cada escaneo: la firma, un solo registro por persona y actividad, y el nombre que lee el staff.

### 1.4 Presentaciones del domingo
- **Equipo** (`/teams`, tarjeta "Presentació final", al final de la página, solo con plaza):
  - elección de challenge hasta el sábado 14:00. **Se elige una sola vez**: después es fija y solo la cambia el staff (el servidor responde `challenge-locked`, también desde el ticket y desde el PATCH del líder);
  - **ticket de presentación** de 9:00 a 12:00. Muestra el challenge del equipo como dato fijo (no se elige ahí). Con las rondas side encendidas pregunta además una side challenge **opcional** (como máximo una, de la lista configurada en el panel) y si quieren que los vea el jurado de sponsors. Editable hasta las 12:00;
  - si el staff cambia el challenge de un equipo después del sorteo, su turno pendiente pasa al final de la cola del jurado del challenge nuevo, en la misma operación, y queda en el log como `challenge_follow`;
  - turno con jurado, sala, hora y grupos delante, sin nombres de otros equipos.
- **Staff** (`/admin/tickets/pitch`):
  - jurados por challenge;
  - **sorteo con semilla**: primero side challenge, después "sí" a sponsors, después el resto. El bloque "Draw the order" está **arriba del panel** (debajo del estado), en escritorio y en móvil, hasta que se publica el orden;
  - borradores numerados y publicar;
  - mover, saltar o reencolar (motivo opcional, "Motiu (opcional però recomanat)"; vacío se guarda como `(sense motiu)`; quién, cuándo y qué, siempre en el log);
  - escáner por jurado.
- **Cola por aula**:
  - cuenta grupos y la arranca **el primer miembro escaneado**;
  - aviso de retraso a +2 min y avance automático opcional a +4;
  - turnos de 6 min (5 de presentación + 1 de cambio) desde las 14:00.
- **Segundos turnos**: ronda de side challenge en las aulas 4 y 5 del plan (los números de aula se configuran en el panel; finalistas cargados a mano) y equipos subidos por la AED al final de una cola. Los solapes se rechazan si no hay 6 min de margen, salvo que se fuercen con motivo.
- **Correos opcionales**: al publicar el orden y cuando queda 1 grupo delante. Uno por miembro, nunca dos veces.
- **Dos personas cambiando lo mismo a la vez**: gana la primera y la otra ve el aviso "changed".

### 1.5 Landing
- Programa del domingo en el panel "Horari" (con su interruptor): 09:00 esmorzar · 12:00 entregas · 13:00 dinar · 14:00–17:00 demos · 17:30 cerimònia.

### 1.6 Textos
- Catalán más natural en el portal, las FAQ y los correos (`a4330b3`), sin frases técnicas de relleno. El aviso de las xerrades no cambia.
- El panel de staff está en inglés, salvo la etiqueta del motivo ("Motiu (opcional però recomanat)"), que se dejó en catalán a propósito (`2d7c999`).

### 1.7 Base de datos: 4 migraciones, solo añaden
| Migración | Crea (colecciones vacías) |
|---|---|
| `1790000700_data_missions.js` | `mission_scans`, `mission_settings`, `mission_subscriptions`, `mission_notifications` |
| `1790000800_tickets.js` | `ticket_settings`, `vr_slots`, `vr_tickets`, `pitch_juries`, `pitch_presenters`, `pitch_slots`, `ticket_audit`, `ticket_notifications` |
| `1790001400_pitch_registrations.js` | `pitch_registrations` |
| `1790001500_pitch_rounds.js` | `pitch_extra_slots` (segundos turnos). Además, 3 campos opcionales en `pitch_registrations`: `side_challenge`, `sponsor_jury` y `updated_by` |

- No borran, renombran ni cambian el tipo de nada que ya exista. La única que toca una colección ya creada es la 1500, que añade campos opcionales a `pitch_registrations` (de esta misma rama).
- Todas las escrituras van por endpoints Go: ninguna regla deja crear filas desde el navegador.
- Las reglas de lectura "solo su dueño" exigen además sesión iniciada. Así, una fila sin dueño nunca la ve alguien sin sesión.
- Los **índices únicos** son los que hacen seguro tener 450 personas a la vez:
  - asiento por franja y un turno por persona;
  - posición por jurado y un turno por equipo;
  - un ticket por equipo;
  - una visita por persona y misión.

---

## 2. Interruptores (todos APAGADOS por defecto)

| Variable | Lado | Qué enciende |
|---|---|---|
| `PUBLIC_MISSIONS_ENABLED` | web | Data Missions (`true`, o `mock` con datos inventados) |
| `PUBLIC_TICKETS_ENABLED` | web | VR y presentaciones (`true` / `mock`) |
| `PUBLIC_PITCH_ROUNDS_ENABLED` | web | Rondas side, solo en `mock` |
| `PUBLIC_SCHEDULE_ENABLED` | web | Programa del domingo en la landing |
| `TICKETS_ENABLED` | backend | Rutas de tickets. Apagado, no existe ninguna |
| `PITCH_ROUNDS_ENABLED` | backend | Ticket con side challenge y segundos turnos |
| `TICKETS_NOTIFY_ENABLED` · `TICKETS_NOTIFY_DRY_RUN` | backend | Correos de presentaciones · solo al log |
| `MISSIONS_NOTIFY_ENABLED` · `MISSIONS_NOTIFY_DRY_RUN` | backend | Recordatorios de misiones · solo al log |
| `DISCORD_WEBHOOK_URL` | backend | Un post por misión al canal. Solo se lee con `MISSIONS_NOTIFY_ENABLED` encendido |

Dónde se encienden:
- **Web**: Cloudflare Pages → *Settings → Variables* (Production o Preview) → redeploy. Se leen al hacer el build.
- **Backend**: `deploy/.env` en el VPS, y después `docker compose -f deploy/compose.yaml up -d`.

Orden: **primero el backend y después la web**. Para apagar, al revés.

> Con `PITCH_ROUNDS_ENABLED`, las respuestas del ticket se guardan en la fila del equipo en `pitch_registrations`, y los segundos turnos en `pitch_extra_slots`. Las dos colecciones son solo para staff; ninguna persona participante puede leerlas. `ticket_settings` solo guarda configuración: la lista de side challenges, sin datos de equipos.

---

## 3. Lo que cambia aunque todo esté apagado
- **`/qr`**: ya no hay botón de generar ni cuenta atrás.
  - Con el backend nuevo, el código vale todo el fin de semana.
  - Con la web nueva y el **backend viejo**, el código **caduca a los 15 min sin avisar**.
  - Por eso, al llevar esto a `main`, **el backend se actualiza antes que la web, o a la vez** (§5.4).
- **Backend**: las rutas `/api/missions/*` existen siempre, pero solo para staff.

---

## 4. Probar en local

Todos los comandos son desde `datathon2026/web-datathon/`. **Nada de esto toca la BD real, envía correos de verdad ni publica nada.**

### 4.1 Antes de nada: que no apunte a producción

| Comprobación | Comando | Debe salir |
|---|---|---|
| No hay BD real | `ls backend/pb_data deploy/pb_data deploy/.env 2>&1` | "No such file" en los tres |
| A qué API va la web | `grep -o '^PUBLIC_POCKETBASE_URL=https\?://[^/:]*' frontend/.env` | `http://127.0.0.1` |
| Nada peligroso en la terminal | `env \| cut -d= -f1 \| grep -E 'SMTP\|DISCORD\|TICKETS\|MISSIONS\|PITCH\|JWT\|ADMIN\|PB_'` | nada |
| Sin `sendmail` | `command -v sendmail \|\| echo no` | `no` |

Si la segunda sale `api.datathon.cat`, **para**. Pasa siempre `PUBLIC_POCKETBASE_URL=http://127.0.0.1:8090` en el comando de la web.

Reglas que lo mantienen todo en local:
- el backend siempre lleva `--dir /tmp/...` (nunca `go run . serve` sin `--dir`);
- el correo va a un buzón falso;
- las cuentas son `@datathon.test`;
- `mock` no escribe en ningún backend;
- **nunca** pongas `DISCORD_WEBHOOK_URL` en local.

### 4.2 Pruebas automáticas (unos 5 minutos)

```bash
cd backend && go vet ./... && go test ./... && cd ..
```

```bash
cd frontend && bun test src/lib && bun run check && bun run build && cd ..
```

```bash
bash scripts/tickets/test-local.sh
```

```bash
bash scripts/tickets/test-notify.sh
```

```bash
bash scripts/tickets/test-local.sh --load
```

Qué es cada una:
- **`test-local.sh`**: integración contra un PocketBase **temporal** en `/tmp`, que se borra al acabar. Migra después de las migraciones de `main`, comprueba que no cambia ningún dato existente, hace `down` y `up` con datos dentro y prueba con el interruptor apagado.
- **`test-notify.sh`**: los correos, contra un buzón falso.
- **`test-local.sh --load`**: prueba de carga con 450 participantes, 129 equipos y 40 staff.

`bun run lint` falla en archivos que no son de esta rama (tipos generados y archivos de `main`). Cloudflare no lo pasa.

### 4.3 Arrancar para probar a mano

Tres terminales:

```bash
rm -rf /tmp/datathon-prueba && mkdir -p /tmp/datathon-prueba
```

**Terminal 1, buzón falso**:

```bash
python3 scripts/tickets/smtp_sink.py 2525 /tmp/datathon-prueba/correu
```

**Terminal 2, backend temporal**:

```bash
cd backend
JWT_SECRET=prueba-local PB_DEV_SEED=true ADMIN_EMAILS=staff@datathon.test SMTP_HOST=127.0.0.1 SMTP_PORT=2525 TICKETS_ENABLED=true PITCH_ROUNDS_ENABLED=true go run . serve --http=127.0.0.1:8090 --dir /tmp/datathon-prueba/pb_data
```

**Terminal 3, web.** Con datos inventados (`mock`):

```bash
cd frontend
PUBLIC_MISSIONS_ENABLED=mock PUBLIC_TICKETS_ENABLED=mock PUBLIC_PITCH_ROUNDS_ENABLED=true PUBLIC_SCHEDULE_ENABLED=true PUBLIC_REGISTRATION_OPEN=true PUBLIC_POCKETBASE_URL=http://127.0.0.1:8090 bun run dev
```

Con el backend local, cambia `mock` por `true` en las dos primeras variables:

```bash
cd frontend
PUBLIC_MISSIONS_ENABLED=true PUBLIC_TICKETS_ENABLED=true PUBLIC_PITCH_ROUNDS_ENABLED=true PUBLIC_SCHEDULE_ENABLED=true PUBLIC_REGISTRATION_OPEN=true PUBLIC_POCKETBASE_URL=http://127.0.0.1:8090 bun run dev
```

Antes, prepara una escena (con el backend parado):

```bash
python3 scripts/tickets/seed-live-demo.py /tmp/datathon-prueba/pb_data/data.db
cp -a /tmp/datathon-prueba/pb_data /tmp/datathon-prueba/pb_data.limpio
```

Abre http://127.0.0.1:5173/login (con `127.0.0.1`, no `localhost`, por WSL2).

**Cuentas** (contraseña `datathon123`):
- `verified@datathon.test` (con plaza), `pending@datathon.test` y `draft@datathon.test`;
- staff: `staff@datathon.test`, por `/admin-login`. El código llega al buzón; para verlo:

  ```bash
  python3 scripts/tickets/last-mail.py /tmp/datathon-prueba/correu
  ```

**Horas.** Con backend local, las misiones tienen sus horas reales (noviembre). El staff las abre en `/admin/missions`, poniendo la hora en el pasado o marcando "active". La ventana del ticket se abre con su interruptor en `/admin/tickets/pitch`.

**Resetear**:
- en `mock`, recarga la pestaña;
- con backend local, para el backend, ejecuta esto y vuelve a arrancarlo:

  ```bash
  rm -rf /tmp/datathon-prueba/pb_data && cp -a /tmp/datathon-prueba/pb_data.limpio /tmp/datathon-prueba/pb_data
  ```

Al acabar, `Ctrl+C` en las tres terminales y:

```bash
rm -rf /tmp/datathon-prueba
```

### 4.4 Móvil y QR real
La cámara del navegador solo funciona en `https` o en `localhost`.

**Android como escáner, sin red (recomendado):**
1. Activa la depuración USB y conecta el cable.
2. En Chrome de Windows, `chrome://inspect/#devices` → *Port forwarding*: `5173 → 127.0.0.1:5173` y `8090 → 127.0.0.1:8090`.
3. En el móvil, abre `http://localhost:5173`.

**Cualquier móvil (también iPhone) enseñando el QR, por el wifi de casa** (nunca en eduroam ni en una wifi pública):
1. Pon un puente temporal en PowerShell como administrador. `<IP_WSL>` sale de `hostname -I` en WSL:

   ```powershell
   netsh interface portproxy add v4tov4 listenport=5173 listenaddress=0.0.0.0 connectport=5173 connectaddress=<IP_WSL>
   netsh interface portproxy add v4tov4 listenport=8090 listenaddress=0.0.0.0 connectport=8090 connectaddress=<IP_WSL>
   New-NetFirewallRule -DisplayName "datathon-prueba" -Direction Inbound -Protocol TCP -LocalPort 5173,8090 -Action Allow -Profile Private
   ```

2. Arranca el backend con `--http=0.0.0.0:8090`.
3. Arranca la web así. `<IP_PC>` es la IPv4 del Wi-Fi que sale en `ipconfig`; el resto de variables, como en §4.3:

   ```bash
   cd frontend
   PUBLIC_MISSIONS_ENABLED=true PUBLIC_TICKETS_ENABLED=true PUBLIC_SCHEDULE_ENABLED=true PUBLIC_REGISTRATION_OPEN=true PUBLIC_POCKETBASE_URL=http://<IP_PC>:8090 PUBLIC_APP_URL=http://<IP_PC>:5173 bun run dev --host 0.0.0.0
   ```

4. En el móvil, `http://<IP_PC>:5173/qr`. El portátil escanea con su webcam.
5. **Quita el puente al terminar**:

   ```powershell
   netsh interface portproxy delete v4tov4 listenport=5173 listenaddress=0.0.0.0
   netsh interface portproxy delete v4tov4 listenport=8090 listenaddress=0.0.0.0
   Remove-NetFirewallRule -DisplayName "datathon-prueba"
   ```

### 4.5 Lista mínima de pruebas a mano
- [ ] **Todo apagado**: el portal y la landing se ven como hoy. `/data-missions`, `/admin/missions` y `/admin/tickets` llevan al dashboard.
- [ ] **Sin plaza**, escribiendo `/data-missions` a mano: candado. **Sin sesión**: lleva a login.
- [ ] **Misiones**:
  - una misión abierta a mano se abre para todas las cuentas;
  - cada casilla lleva su nombre y su estado (icono + texto);
  - niveles con 3, 4, 7 y 10 misiones;
  - aviso de charlas visible;
  - "Desbloqueja l'Eixample", eslogan, "Midnight snack" y la Sagrada Família nueva.
- [ ] **QR**: no cambia al recargar ni pasados 15 min; un escaneo repetido da "Already done"; un QR inventado no vale; la puerta (`/admin/attendance`) funciona.
- [ ] **VR**:
  - tabla de horas sin nombres, cambiar de hora y franja llena;
  - puerta antes, dentro y después de la ventana;
  - cancelar con motivo (sale en el log).
- [ ] **Ticket de presentación**:
  - uno por equipo;
  - el challenge sale como dato fijo, sin desplegable; la side challenge se puede dejar vacía;
  - el staff cambia el challenge después del sorteo → el turno pasa al jurado nuevo (`challenge_follow` en el log);
  - dos miembros a la vez → "changed";
  - después de cerrar no se puede editar;
  - sin ticket → fuera del sorteo.
- [ ] **Sorteo**:
  - turnos cada 6 min desde las 14:00 y side challenge primero;
  - la misma semilla da el mismo orden;
  - publicar, y que el equipo vea sala, hora y grupos delante.
- [ ] **Cola**:
  - el primer escaneo arranca el turno;
  - "Start presentation (no scan)" con motivo y sin motivo (el log dice `(sense motiu)`);
  - "Draw the order" está arriba del panel, también a 360 px;
  - saltar o mover;
  - aviso a +2 min;
  - correos "queda 1" una sola vez (en el buzón falso).
- [ ] **Segundos turnos**: cargar finalistas en el aula 4 o 5; un solape se rechaza si no se fuerza.
- [ ] **Dos staff a la vez** sobre lo mismo: gana el primero.
- [ ] **Horario del domingo** en la landing con su interruptor.
- [ ] **"Presentació final"**, la última tarjeta de `/teams`.
- [ ] **360 px, tablet y escritorio**: sin scroll horizontal. Teclado: todo alcanzable y foco visible. Consola sin errores. No hay modo oscuro.
- [ ] **Imprimir el horario** (Ctrl+P): mira si se lee el texto (no hay estilos de impresión).
- [ ] **Concurrencia casera**: 3–4 ventanas con cuentas distintas pidiendo a la vez la última plaza de una franja → solo una la consigue.

### 4.6 Resultados ya comprobados (2026-10-24, BD temporales, 0 correos)

| Batería | Resultado |
|---|---|
| Go | 85 PASS |
| Web (`bun test`) | 96 PASS |
| `check` / `build` | 0 errores / OK |
| `test-local.sh` | 140 PASS (incluye que ninguna persona participante lee respuestas ni segundos turnos, el challenge fijo y el turno que sigue al challenge nuevo) |
| `test-notify.sh` | 13 PASS |
| Carga | 33 PASS |
| Rutas sin sesión | 27/27 → 401. Ninguna fila visible sin sesión en las 14 colecciones, ni siquiera filas con el dueño vacío |

Detalle de la carga:
- **450 turnos de VR a la vez**: 160 plazas asignadas, nunca más de 16 por franja, 0 errores, p95 620 ms.
- **450 tickets a la vez**: 129, uno por equipo; p95 537 ms.
- **40 staff en el borrador**: sin pisarse.
- **800 escaneos sobre 20 QR**: 20 visitas.
- **Riesgo confirmado**: con los límites por IP por defecto de PocketBase, 600 de 900 peticiones desde una sola IP se rechazan (429). Hay que cambiarlos en producción (§5.6).

### 4.7 Lo que no se puede probar en local
- **BD real**: se ensaya sobre una copia en el servidor (§5.3).
- **Correo real**: en producción, primero `*_DRY_RUN=true`.
- **Red del recinto, servidor y túnel**: ensayo con el staff el día antes.
- **Cámaras de los móviles del staff**: ese mismo ensayo.
- **Puntuación VR con backend**: no existe todavía.

---

## 5. Llevar a producción

> Solo con todas las condiciones de §0.2 marcadas.

Cómo está montado (`deploy/README.md`):
- **Web**: Cloudflare Pages. Cada push a `main` se publica en www.datathon.cat; cada push a otra rama crea una preview **pública** en `*.pages.dev` que usa **la API de producción**.
- **Backend**: PocketBase en un VPS (`/opt/datathon`), desplegado a mano. **Las migraciones se aplican cuando arranca el backend nuevo**, nunca con un push.
- No hay CI.

### 5.1 Git, sin PR

Mira primero el remoto (no cambia tus ramas):

```bash
git fetch origin
git status -sb
```

**1. Subir la rama** (crea la preview pública; con todo apagado solo cambia `/qr`):

```bash
git push -u origin feature/activities-tickets
```

**2. Llevarla a `dev`** (fast-forward):

```bash
git switch dev
git pull --ff-only
git merge --ff-only feature/activities-tickets
git push origin dev
git switch feature/activities-tickets
```

**3. Llevar `dev` a `main`**, solo junto con la actualización del backend (§5.4):

```bash
git switch main
git pull --ff-only
git merge --ff-only dev
git push origin main
git switch feature/activities-tickets
```

Si un `--ff-only` falla, **para**: alguien ha subido algo. Nunca `--force` ni `rebase`. Las protecciones de rama de GitHub pueden obligar a hacerlo por PR.

### 5.2 Orden completo (solo con §0.2 cumplido)
1. Copia de seguridad (§5.3).
2. Ensayo sobre una copia (§5.3).
3. Migración: solo el esquema, con el backend viejo (§5.3).
4. Subir el código con **los interruptores apagados** (§5.4).
5. Cargar los datos reales (§5.5).
6. Encender poco a poco (§5.6).
7. Si algo falla, vuelta atrás (§5.7).

### 5.3 Migración segura y sin que se note

**Quién**: quien tenga SSH al VPS, donde está `deploy/.env`. Desde un portátil no se puede: la BD es un archivo SQLite dentro del servidor.

**Idea**: aplicar solo las migraciones con la imagen nueva y volver a arrancar la imagen vieja.
- Entran las 14 colecciones vacías (y 3 campos opcionales); el resto del backend no cambia.
- 10–30 s sin servicio: hazlo a una hora tranquila.
- `migrate up` solo cambia el esquema: no arranca el servidor ni envía correos.
- Avisa antes a quien tenga acceso al VPS para que nadie actualice mientras tanto.

**Preparar la imagen nueva** (no toca lo que está en marcha):

```bash
cd /opt/datathon
git fetch origin
git worktree add /root/nuevo origin/dev   # dev, ya revisada (§0.1, paso 4)
docker build -t datathon-nuevo /root/nuevo/backend
```

**Copia de seguridad**: panel `https://api.datathon.cat/_/` → *Settings → Backups → Initialize new backup* → descarga el zip y comprueba que está en R2.

**Ensayo sobre una copia** (en el VPS, no en tu portátil: son datos personales). `.backup` hace una copia coherente aunque el servidor esté en marcha:

```bash
apt install -y sqlite3
mkdir -p /root/ensayo
sqlite3 /opt/datathon/deploy/pb_data/data.db ".backup /root/ensayo/data.db"
cp /root/ensayo/data.db /root/ensayo/antes.db
```

```bash
cd /root/ensayo
TABLAS=$(sqlite3 antes.db "select name from sqlite_master where type='table' and name not like 'sqlite_%' and name not in ('_migrations','_collections')")
for t in $TABLAS; do echo "$t $(sqlite3 antes.db ".dump $t" | sha256sum)"; done > antes.txt
docker run --rm -e JWT_SECRET=x -v /root/ensayo:/app/pb_data datathon-nuevo /app/pocketbase migrate up --dir=/app/pb_data
for t in $TABLAS; do echo "$t $(sqlite3 data.db ".dump $t" | sha256sum)"; done > despues.txt
diff antes.txt despues.txt && echo "IGUALES: ningún dato existente ha cambiado"
sqlite3 data.db "select name from _collections order by created desc limit 14"
```

- **El `diff` no debe sacar nada.** Se comparan, fila a fila, todas las tablas que ya existían.
- **La última línea** debe listar las 14 colecciones nuevas.

Comprueba también que **la imagen vieja arranca** sobre la copia migrada. Va en otro puerto y sin `deploy/.env`, así que no hay SMTP ni avisos. En lugar de `<imagen vieja>`, pon la que da `docker images`:

```bash
docker run --rm -d --name ensayo-viejo -e JWT_SECRET=x -v /root/ensayo:/app/pb_data -p 127.0.0.1:8099:8090 <imagen vieja>
curl http://127.0.0.1:8099/api/health
docker stop ensayo-viejo
```

**Migración de verdad.** La copia (`cp -a`) se hace con el servidor parado, así que es exacta. El `up -d` va **sin `--build`**: vuelve la imagen vieja.

```bash
cd /opt/datathon
mkdir -p /root/copias
docker compose -f deploy/compose.yaml stop pocketbase
cp -a deploy/pb_data /root/copias/pb_data.antes-$(date +%Y%m%d-%H%M)
docker run --rm -e JWT_SECRET=x -v /opt/datathon/deploy/pb_data:/app/pb_data datathon-nuevo /app/pocketbase migrate up --dir=/app/pb_data
docker compose -f deploy/compose.yaml up -d
curl https://api.datathon.cat/api/health
```

En el panel deben aparecer las 14 colecciones, vacías.

Para limpiar:

```bash
rm -rf /root/ensayo
git worktree remove /root/nuevo
```

**¿Las pruebas en local afectan a los usuarios?** No: usan BD temporales en `/tmp`. Lo único que va contra producción son:
- las previews `*.pages.dev`;
- una web local con `PUBLIC_POCKETBASE_URL` apuntando a `api.datathon.cat`;
- los scripts de `scripts/tickets/` con un `PB_URL` que no sea local.

### 5.4 Subir el código (todo apagado)
En la misma ventana de tiempo, para que el QR no caduque (§3):
1. Merge a `main` (§5.1, paso 3).
2. En el VPS, actualiza el backend:

   ```bash
   cd /opt/datathon
   git switch main
   git pull --ff-only
   docker compose -f deploy/compose.yaml up -d --build
   ```

3. Comprueba:
   - el log dice `tickets: off`;
   - `/api/health` responde;
   - `/qr` funciona y la web normal también.

### 5.5 Datos reales

| Dato | Dónde | Comprobación |
|---|---|---|
| Horas de misiones y charlas | Código (`missions.ts` + `missions_rules.go`, marcados `TODO(dia-D)`). Por un cambio de última hora, `/admin/missions` | Un test falla si la web y el servidor no coinciden |
| Staff | `ADMIN_EMAILS` en `deploy/.env` | Entran por `/admin-login` |
| Franjas de VR | `/admin/tickets` → "Draw the slots" | La tabla enseña plazas libres |
| Jurados y aulas (5) | `/admin/tickets/pitch` | Un challenge en un solo jurado |
| Side challenges | `/admin/tickets/pitch` | Un ticket solo admite una que exista |

Ensáyalo antes en local (§4.3) con los mismos valores.

### 5.6 Encendido gradual

| Cuándo | Qué |
|---|---|
| Semanas antes | Migración (§5.3) y código (§5.4). **Límites por IP de PocketBase**: panel → *Settings → Application → Rate limiting*, porque con la regla por defecto (`/api/` 300 cada 10 s) la wifi del recinto se queda fuera |
| Cuando las horas estén cerradas | `PUBLIC_SCHEDULE_ENABLED=true` |
| Día antes | Backup manual. `TICKETS_ENABLED=true` → `PUBLIC_MISSIONS_ENABLED=true` y `PUBLIC_TICKETS_ENABLED=true`. Cargar datos (§5.5). Ensayo con el staff y sus móviles |
| Día antes, si hay correos | `TICKETS_NOTIFY_ENABLED=true` + `TICKETS_NOTIFY_DRY_RUN=true`. Mira en el log a quién escribiría y después quita el dry-run |
| Sábado | 08:30 check-in. Las misiones se abren solas a su hora; VR de 16:30 a 19:00. A las 14:00 se cierra la elección de challenge |
| Domingo antes de las 9:00 | Si hay rondas side: `PITCH_ROUNDS_ENABLED=true` (§0.3, n.º 7) |
| Domingo 9:00–12:00 | Ticket de presentación |
| Domingo 12:00–12:40 | Generar, revisar y **publicar el orden** (tope antes de comer) |
| Domingo 14:00 | Demos; un staff con el escáner en cada aula |
| Domingo ≈16:00 | Ronda final de side challenge (aulas 4 y 5) |
| Domingo 17:30 | Ceremonia y puesto de premios |
| Después | Apagar los avisos |

### 5.7 Vuelta atrás y plan B

| Problema | Qué hacer |
|---|---|
| La web nueva falla | Quitar `PUBLIC_*_ENABLED` y redeploy, o *Rollback* al deploy anterior en Cloudflare (segundos) |
| El backend falla en tickets | `TICKETS_ENABLED` fuera + `up -d`. Las rutas desaparecen; los datos se quedan |
| El backend no arranca | Volver al commit anterior + `up -d --build` |
| La BD quedó mal | Restaurar la copia (abajo). Se pierde lo escrito después de hacerla |
| Muchos 429 | Subir o quitar la regla de `/api/` en *Rate limiting* |
| Un escáner no lee un QR | "Change" manual con motivo (queda en el log) |
| Salen correos que no tocan | `*_NOTIFY_ENABLED` fuera + `up -d` |

Restaurar la copia:

```bash
cd /opt/datathon
docker compose -f deploy/compose.yaml stop pocketbase
mv deploy/pb_data deploy/pb_data.fallida
cp -a /root/copias/pb_data.antes-<fecha> deploy/pb_data
docker compose -f deploy/compose.yaml up -d
```

**No uses `migrate down` en producción**: borra las colecciones nuevas con todos sus datos.

### 5.8 A comprobar antes de empezar
- Quién tiene acceso al VPS y qué rama sigue `/opt/datathon`.
- Si las copias nocturnas a R2 funcionan y se pueden restaurar.
- Protecciones de rama de `main` y `dev` en GitHub.
- Qué valores tienen los `PUBLIC_*_ENABLED` en las variables de *Preview* de Cloudflare.
- IP de salida del wifi del recinto (límites por IP).
- Límites de envío del SMTP.

---

## 6. Dónde está cada cosa

| Qué | Dónde |
|---|---|
| Reglas (TS ↔ Go, con los mismos tests) | `frontend/src/lib/missions/`, `frontend/src/lib/tickets/` ↔ `backend/extensions/*_rules.go` |
| Endpoints | `backend/extensions/missions.go`, `tickets*.go` |
| Interruptores de la web | `frontend/src/lib/config/site.ts` |
| Programa del domingo | `frontend/src/lib/config/program.ts` |
| Pantallas | `routes/(app)/data-missions`, `routes/(app)/teams`, `routes/(app)/(verified)/qr`, `routes/admin/missions/**`, `routes/admin/tickets/**` |
| Textos | `frontend/src/lib/i18n/ca.ts` y `en.ts` |
| Migraciones | `backend/pb_migrations/1790000700_*`, `1790000800_*`, `1790001400_*`, `1790001500_*` |
| Formularios del equipo | `frontend/src/lib/components/tickets/` (`ChallengePick.svelte`, `PitchSignup.svelte`) |
| Pruebas de integración y carga | `scripts/tickets/` |

## 7. Decisiones

| Decisión | Por qué |
|---|---|
| Todo apagado por defecto, y la BD solo añade | Nada visible antes de tiempo; volver atrás = apagar |
| Escrituras solo por endpoints | Reglas, motivos y log en un único sitio |
| Reglas duplicadas TS ↔ Go con los mismos tests | Los datos inventados y el servidor no pueden discrepar sin que falle un test |
| QR fijo | Un único código todo el fin de semana; la seguridad la dan la firma, los índices únicos y el nombre que lee el staff |
| Misiones por hora, para todo el mundo | Nadie se queda fuera por no haber hecho la anterior |
| VR individual, con tabla de horas | Sin plazas retenidas por equipos |
| Cola de grupos que arranca con el primer escaneo | El jurado no espera al equipo entero y queda registrado quién presentó |
| Sorteo con semilla guardada | Se puede repetir y explicar |
| "Gana el primero" | Dos personas no se pisan sin enterarse |
