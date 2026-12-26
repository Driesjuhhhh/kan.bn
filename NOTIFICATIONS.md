# Herinneringen voor vervaldatums (fork)

## Omgevingsvariabelen (in `.env`)

| Variabele | Waarvoor |
| --- | --- |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Web push. Zonder alle drie de VAPID-variabelen staat push uit. |
| `VAPID_SUBJECT` | Contactadres, bv. `mailto:jij@example.com`. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_SECURE`, `EMAIL_FROM` | E-mailherinneringen. |
| `NEXT_PUBLIC_BASE_URL` | Basis van de link in e-mails. |

Push werkt enkel via HTTPS. Op iPhone/iPad moet Kan op het beginscherm staan.

VAPID-sleutels maak je eenmalig aan:

```sh
npx web-push generate-vapid-keys
```

Bewaar ze. Na nieuwe sleutels moet iedereen push uit- en weer aanzetten.

## Eerst een backup

Zoek de projectnaam van de draaiende installatie met `docker compose ls` en gebruik die
overal bij `-p`. Met een andere projectnaam start je met een **lege** database.

```sh
docker compose -p <project> exec -T postgres pg_dump -U kan -Fc kan_db > kan-backup.dump
```

## Bouwen en starten

```sh
docker compose -p <project> -f docker-compose.yml -f docker-compose.fork.yml up -d --build
```

Gebruik beide `-f`-bestanden ook bij latere commando's, anders draait weer de officiële image.

## Terugdraaien

De migratie voegt enkel kolommen en een tabel toe, dus de officiële image werkt op dezelfde database:

```sh
docker compose -p <project> -f docker-compose.yml up -d --pull always
```

Is de data zelf stuk, zet dan de backup terug (dit overschrijft alles sinds de backup):

```sh
docker compose -p <project> stop web
docker compose -p <project> exec -T postgres pg_restore -U kan -d kan_db --clean --if-exists < kan-backup.dump
```

## Synchroniseren met upstream

Controleer de volgorde van de migraties in `packages/db/migrations/meta/_journal.json`.
Drizzle slaat een migratie over als haar `when` ouder is dan de laatst toegepaste. Een
upstream-migratie van vóór `AddDueDateReminders` wordt op deze database dus stil overgeslagen:
genereer of nummer die dan opnieuw (hogere `when`) en test eerst op een kopie van de backup.
