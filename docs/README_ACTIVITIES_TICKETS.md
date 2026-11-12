# Actividades del fin de semana: Data Missions, VR y presentaciones

Tres partes, cada una con su propio interruptor y **apagada por defecto**. Subir el código no enciende nada: una parte apagada no tiene pestaña, ni pantalla de staff, ni rutas en el servidor.

| Parte | Qué es | Web (Cloudflare Pages) | Servidor (`deploy/.env`) |
|---|---|---|---|
| **Data Missions** | Juego del fin de semana: 11 misiones en el mapa del Eixample, escaneo del QR y premios por nivel | `PUBLIC_MISSIONS_ENABLED` | `MISSIONS_NOTIFY_ENABLED`, `MISSIONS_NOTIFY_DRY_RUN` y `DISCORD_WEBHOOK_URL` (avisos) |
| **VR** | Turnos del sábado de 16:30 a 19:00, puerta y puntuación | `PUBLIC_VR_ENABLED` | `VR_ENABLED` |
| **Presentaciones** | Challenge del equipo, inscripción del domingo, sorteo, colas y jurado | `PUBLIC_PITCH_ENABLED` | `PITCH_ENABLED`, `PITCH_ROUNDS_ENABLED`, `PITCH_NOTIFY_ENABLED` y `PITCH_NOTIFY_DRY_RUN` |

Cada parte necesita su interruptor en los dos lados.

- **En la web** solo enciende el valor exacto `true`. Se lee al compilar: después de cambiarlo hay que redesplegar (*Deployments → Retry deployment*).
- **En el servidor** encienden `true`, `1`, `yes` y `on`. Después de cambiarlo, en `/opt/datathon`: `docker compose -f deploy/compose.yaml up -d`.

## Qué hace cada parte

### Data Missions

- **Participante** (`/data-missions`, solo con plaza):
  - mapa con 11 misiones, que se abren a su hora para todo el mundo;
  - su progreso y el premio que le toca: 4 misiones = Data Explorer, 7 = Data Runner, 10 = Data Master;
  - para recoger premio hace falta haber ido como mínimo a una de las tres xerrades.
- **Staff:**
  - `/admin/missions`: horas, pausas, puesto de premios y resumen;
  - `/admin/missions/scan`: escáner por misión. Una visita por persona y misión, y sale el nombre.
- **Avisos:** un mensaje en el canal de Discord 5 minutos antes de cada misión (`missions_notify.go`). Ninguno por correo: un canal llega a todo el mundo a la vez, y una lista de correos no puede salir en 5 minutos sin que Gmail la frene. La web enlaza al Discord.

### VR

- **Franjas:** de 15 minutos con 16 plazas, de 16:30 a 19:00 (10 franjas, 160 plazas).
- **Participante:** elige hora o pide "la primera lliure", y puede cambiarla hasta que empiece su franja. Lo encuentra dentro de la misión `vr` si las misiones están encendidas, o en `/vr` si no.
- **Staff** (`/admin/tickets`):
  - dibujar las franjas, cerrar la cola y cambiar a una persona de turno;
  - **VR door**: es el escáner de misiones fijado a la VR, y funciona aunque las misiones estén apagadas;
  - **VR scores**: los puntos de cada franja, desempates y final. Nada se borra: una corrección es una entrada nueva.
- **Renuncias:** quien renuncia (por el portal o por staff) libera su plaza.

### Presentaciones

- **Elección de challenge:** cualquier miembro, hasta el sábado a las 14:00. Después solo la cambia el staff.
- **Inscripción para presentar:** el domingo de 9:00 a 12:00. Un equipo que no se inscribe queda fuera del sorteo.
- **Sorteo con semilla,** en borradores numerados. Se publica el orden y cada equipo ve en `/teams` su jurado, su sala, su hora y cuántos grupos tiene delante.
- **Colas por aula** desde las 14:00, de 6 minutos por equipo. El escáner del jurado arranca el turno con el primer miembro escaneado.
- **Rondas side** (`PITCH_ROUNDS_ENABLED`): el ticket pregunta además por una side challenge y por el jurado de sponsors, y hay segundos turnos.
- **Correos** (`PITCH_NOTIFY_ENABLED`): uno por miembro cuando se publica el orden y otro cuando solo queda un grupo delante, con el mismo estilo que el resto.
  - **Cuándo publicar:** salen de uno en uno por la cola de correo, y unas 410 personas tardan unos 35 minutos. Publica el orden antes de las 13:00.
  - **Si Gmail frena:** con una respuesta 4xx la cola entera se para 15 minutos (`holdOffPause` en `mail.go`). El aviso de "queda un grupo delante" puede llegar tarde, así que en sala el staff también llama al siguiente.

## QR

Es el mismo de la puerta y vale **15 minutos**. La página `/qr` lo renueva sola antes de que caduque, así que el que está en pantalla siempre funciona y una captura deja de valer. Todos los escáneres (puerta, misiones, VR y jurado) lo leen con la misma función, `qrTokenUser` en `apis.go`, que comprueba la firma y la caducidad. El servidor comprueba además que la persona siga con plaza.

## Base de datos

Cinco migraciones, todas después de las de `main`. Solo añaden.

| Migración | Crea |
|---|---|
| `1790001500_data_missions.js` | `mission_scans`, `mission_settings` y `mission_notifications` (un aviso de Discord por misión) |
| `1790001600_tickets.js` | `ticket_settings`, `vr_slots`, `vr_tickets`, `pitch_juries`, `pitch_presenters`, `pitch_slots`, `ticket_audit` y `ticket_notifications` |
| `1790001700_pitch_registrations.js` | `pitch_registrations` |
| `1790001800_pitch_rounds.js` | `pitch_extra_slots` y tres campos opcionales en `pitch_registrations` |
| `1790001900_vr_scores.js` | `vr_scores` |

Todas las escrituras pasan por endpoints en Go: ninguna regla deja crear filas desde el navegador. Los índices únicos son los que garantizan, con 450 personas a la vez, una plaza por franja, un turno por persona y equipo, y una visita por persona y misión.

## Las horas

Están en un solo sitio por lado, y una prueba falla si se separan:

- **Horario publicado:** `frontend/src/lib/i18n/ca.ts` y `en.ts`. Los PDF se regeneran con `node frontend/scripts/schedule-pdf.mjs`.
- **Misiones:** `missions_rules.go` y `frontend/src/lib/missions/missions.ts`. `schedule_sync_test.go` comprueba que las dos digan lo mismo y que cada hora salga en el horario publicado.
- **VR y presentaciones:** `tickets_rules.go` y `frontend/src/lib/tickets/vr.ts` y `pitch.ts`, comprobados por el mismo test.

El día del evento, el staff puede mover una misión desde `/admin/missions` sin tocar código.

## Probar en local

Nada de esto toca producción: cada script crea su base de datos en una carpeta temporal y la borra al terminar.

```bash
cd backend && go test ./...                      # reglas, correos, QR y horas
cd frontend && bun test src && bun run check     # web
./scripts/tickets/test-local.sh                  # 140 comprobaciones de VR y presentaciones contra un servidor real
./scripts/tickets/test-local.sh --load           # carga: 450 personas a la vez
./scripts/tickets/test-notify.sh                 # correos de presentaciones, con un buzón falso
set -a && . ./.env && set +a && ./scripts/smoke.sh   # el resto de la plataforma
```

Para verlo en el navegador, levanta el backend con los interruptores del servidor en `.env` y la web con los suyos en `frontend/.env`.

## Llevarlo a producción

1. **Antes:**
   - Haz una copia de seguridad: panel → *Settings → Backups*.
   - Cambia el límite por IP: panel → *Settings → Application → Rate limiting*. La wifi del recinto pone a cientos de personas detrás de una IP. Con el valor por defecto (300 cada 10 s) falla el 59 % de las peticiones, y subiendo solo `/api/` a 3000 cada 10 s **sigue fallando el 16 %** (`scripts/k6/results/500vus-2cpu/RESULTS.md`). El único juego que pasó al 0 % es este (`scripts/k6/run.sh`, `signed-in-free`):

     | Regla | Máximo | Ventana | Audiencia |
     |---|---:|---:|---|
     | `*:auth` | 5000 | 10 s | todos |
     | `*:create` | 5000 | 5 s | todos |
     | `/api/batch` | 3 | 1 s | todos |
     | `/api/` | 3000 | 10 s | solo `@guest` |
2. **Desplegar con todo apagado:** primero el backend, que aplica las migraciones, y después la web. No cambia nada visible.
3. **El día antes, encender en este orden:**
   - en el servidor, `VR_ENABLED` y `PITCH_ENABLED`;
   - en la web, `PUBLIC_MISSIONS_ENABLED`, `PUBLIC_VR_ENABLED` y `PUBLIC_PITCH_ENABLED`.
   - Dibuja las franjas de la VR en `/admin/tickets` y haz el ensayo con el staff, sus móviles y la wifi del recinto.
4. **Avisos:**
   - Misiones: `MISSIONS_NOTIFY_ENABLED=true` y `DISCORD_WEBHOOK_URL` (un webhook del canal de anuncios).
   - Presentaciones: `PITCH_NOTIFY_ENABLED=true`.
   - En los dos casos, primero con su `_DRY_RUN=true`. Mira en el log qué haría y después quita el dry run. Comprueba que la hora del mensaje es la de Barcelona: la imagen Docker no trae base de zonas horarias.
5. **Rondas side:** `PITCH_ROUNDS_ENABLED=true` el domingo antes de las 9:00, solo si las hay.
6. **Para apagar:** al revés. Los datos se quedan.

## Pendiente fuera del código

- **Texto legal de privacidad** para Misiones, VR y presentaciones: redactado el 2026-11-12 y aprobado por AED, en `frontend/src/lib/policies/{ca,en}/privacy.md` (qué se guarda, para qué y con qué base legal). Si cambia lo que guardan las actividades, hay que cambiar también ese texto.
