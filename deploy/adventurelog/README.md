# AdventureLog deployment (templetonbak)

Reproducible source for the self-hosted travel planner that backs the blog's
travel integration. The architecture and decisions live in
[`docs/ADVENTURELOG-INTEGRATION.md`](../../docs/ADVENTURELOG-INTEGRATION.md);
this directory owns the host contract.

## Services

| Service | Image | Port |
| --- | --- | --- |
| `app` | `ghcr.io/seanmorley15/adventurelog:v0.14.0` (digest pinned) | `127.0.0.1:8015` |
| `db` | `postgis/postgis:16-3.5` (digest pinned) | internal only |

The app container is the all-in-one image (nginx + SvelteKit + Django). It is
bound to loopback; the host's `cloudflared` tunnel publishes
`travel.jsquaredadventures.com`.

## Host layout

| Path | Mode | Owner | Contents |
| --- | --- | --- | --- |
| `/srv/adventurelog/docker-compose.yml` | 644 | hermes:hermes | copy of this file |
| `/srv/adventurelog/.env` | 600 | hermes:hermes | secrets, never committed |
| `/srv/adventurelog/media` | 755 | hermes:hermes | bind-mounted uploads (`/code/media`) |
| `/srv/adventurelog/backups` | 700 | root:root | daily dump + media archive |
| `adventurelog_postgres_data` (Docker volume) | - | root | PostgreSQL/PostGIS data |

The templetonBak restic job snapshots `/srv/adventurelog`, so backups leave the
host encrypted. PostgreSQL data itself is not file-backed up: use `pg_dump`.

## Install

```bash
# 1. Host directories and compose file
sudo install -d -o hermes -g hermes /srv/adventurelog /srv/adventurelog/media
sudo install -d -m 700 -o root -g root /srv/adventurelog/backups
install -m 644 deploy/adventurelog/docker-compose.yml /srv/adventurelog/

# 2. Environment (generate real secrets; never reuse the example)
install -m 600 deploy/adventurelog/.env.example /srv/adventurelog/.env
$EDITOR /srv/adventurelog/.env

# 3. Start
cd /srv/adventurelog && docker compose up -d

# 4. Backup units
sudo install -m 644 deploy/adventurelog/adventurelog-backup.service /etc/systemd/system/
sudo install -m 644 deploy/adventurelog/adventurelog-backup.timer   /etc/systemd/system/
sudo install -m 755 deploy/adventurelog/adventurelog-backup /usr/local/bin/adventurelog-backup
sudo systemctl daemon-reload
sudo systemctl enable --now adventurelog-backup.timer
```

## Ingress

The `templetonbak` tunnel (`ede2f4c2-…`) is remotely managed: its ingress lives
in Cloudflare Zero Trust, not in a host config file. Add one entry before the
`http_status:404` catch-all:

```text
travel.jsquaredadventures.com -> http://127.0.0.1:8015
```

plus the DNS record (`CNAME travel -> ede2f4c2-….cfargotunnel.com`, proxied).
Back up the current tunnel configuration before changing it.

## Backup and restore

`adventurelog-backup.timer` runs at 02:30 local, before the 03:00 restic
snapshot. Each run writes `backups/<UTC stamp>/` with `database.dump` (custom
format), `media.tar.gz` and a copy of `.env`, then prunes runs older than 14
days.

Restore rehearsal into a scratch database:

```bash
docker compose -f /srv/adventurelog/docker-compose.yml exec -T db \
  createdb -U adventure adventurelog_restore
docker compose -f /srv/adventurelog/docker-compose.yml exec -T db \
  pg_restore -U adventure -d adventurelog_restore --no-owner --clean --if-exists \
  < /srv/adventurelog/backups/<stamp>/database.dump
docker compose -f /srv/adventurelog/docker-compose.yml exec -T db \
  psql -U adventure -d adventurelog_restore -c 'select count(*) from adventures_collection;'
```

A real restore into `database` stops the app first (`docker compose stop app`),
restores, then starts it again. Keep the original volume until the restored app
has been checked.

## Upgrade policy

Upgrades are manual and pinned:

1. Read the upstream changelog for the target release.
2. Run the backup timer (or the backup script) and verify the new backup directory.
3. Update the image tag and digest in this file, copy it to the host.
4. `docker compose pull && docker compose up -d --wait`.
5. Verify `curl -fsS http://127.0.0.1:8015/health/` and an admin login.

A PostGIS major upgrade (16 → 17) is a dump/restore, never an in-place image bump.
