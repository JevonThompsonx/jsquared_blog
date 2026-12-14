# AdventureLog operations (templetonbak)

Self-hosted travel planner behind the blog's travel integration. Architecture
and decisions: [`docs/ADVENTURELOG-INTEGRATION.md`](../ADVENTURELOG-INTEGRATION.md).
Deployable artifacts: [`deploy/adventurelog/`](../../deploy/adventurelog/).

## Topology

| Piece | Where |
| --- | --- |
| App (AIO: nginx + SvelteKit + Django) | Docker `adventurelog`, `127.0.0.1:8015` |
| Database | Docker `adventurelog-db`, PostGIS 16-3.5, named volume `adventurelog_postgres_data` |
| MCP server | Docker `adventurelog-mcp`, `127.0.0.1:8017` |
| Public hostname | `travel.jsquaredadventures.com` via the `templetonbak` tunnel (`ede2f4c2-…`) |
| Host directory | `/srv/adventurelog` (compose file, `.env`, `media/`, `backups/`, key files) |
| Blog origin | `jsquared-blog.service` on `127.0.0.1:3010`, `/srv/blog/shared` |

Both containers use `restart: unless-stopped`, so they return after the daily
~04:00 reboot. Docker containers have no Mesh route; ingress is loopback plus
the host tunnel.

## Routine commands

```bash
cd /srv/adventurelog
docker compose ps
docker compose logs -f app
curl -fsS http://127.0.0.1:8015/health
docker compose restart app
```

## Configuration

`/srv/adventurelog/.env` (600 `hermes:hermes`) holds the instance secrets;
`.env.example` in the repo lists every variable name. Never copy its values
into a report, ticket, prompt, or commit. The blog reads only:

- `ADVENTURELOG_BASE_URL`
- `ADVENTURELOG_API_KEY` - full-account API key, server-only, stored in
  `/srv/blog/shared/.env` (600 `blog:blog`).

Both are declared in `web/src/lib/env.ts`. AdventureLog has no read-only API
keys (v0.14); create one key per client and rotate it if exposed:

- `blog-integration` - blog server-side client.
- `opencode-mcp` - OpenCode MCP client (`~/.config/opencode/adventurelog-opencode.key`).
- `t3-mcp` - reserved for the T3 MCP registration (`/srv/adventurelog/keys/t3-mcp.key`).

## Identity

- Owner sign-in: WorkOS Connect (OIDC) via allauth social application
  `provider_id=workos`. Redirect URI:
  `https://travel.jsquaredadventures.com/accounts/oidc/workos/login/callback/`.
- WorkOS application `AdventureLog` (`connect_app_01M9STJYQY4C5ADGY1K2WQ81KV`),
  secret stored at `/srv/adventurelog/workos-connect-secret.json` (600).
- Registration is disabled (`DISABLE_REGISTRATION=True`) and the instance is
  private (`ALLOW_PUBLIC_ACCESS=False`). Invite companions from the AdventureLog
  admin panel or let them sign in through WorkOS when their email is invited.
- The Django admin is reachable at `/admin/` after login.

## Backups and restore

`adventurelog-backup.timer` runs daily at 02:30 local (before the 03:00 restic
snapshot). It writes `backups/<UTC stamp>/{database.dump,media.tar.gz,.env}` and
keeps 14 days. `/srv/adventurelog` is in the restic job's `BACKUP_PATHS`
(`/opt/templetonBak/scripts/backup-restic.sh`).

```bash
sudo systemctl start adventurelog-backup.service
sudo journalctl -u adventurelog-backup.service -n 20 --no-pager
```

Restore rehearsal (scratch database, safe):

```bash
cd /srv/adventurelog
DIR=$(sudo find backups -mindepth 1 -maxdepth 1 -type d | sort | tail -1)
docker compose exec -T db createdb -U adventure adventurelog_restore
sudo cat "$DIR/database.dump" | docker compose exec -T db pg_restore -U adventure -d adventurelog_restore --no-owner
docker compose exec -T db psql -U adventure -d adventurelog_restore -c 'select count(*) from adventures_collection;'
docker compose exec -T db dropdb -U adventure adventurelog_restore
```

Real restore: stop `app`, restore into `database`, start `app`, verify a login
and one collection before deleting anything.

## Upgrades

Pinned images only. Back up, read the upstream changelog, update the tag and
digest in `deploy/adventurelog/docker-compose.yml`, copy it to
`/srv/adventurelog`, then `docker compose pull && docker compose up -d --wait`.
Verify `/health` and a login. A PostGIS major upgrade is a dump/restore.

## MCP

`adventurelog-mcp` runs on loopback `8017` with `MCP_ALLOW_DESTRUCTIVE=false`.
OpenCode registers it as a remote MCP server in
`~/.config/opencode/opencode.json`; the header credential comes from
`{file:adventurelog-opencode.key}`. T3 registration is pending owner action
because the key must be entered into T3's secret store.

## Tunnel

The tunnel is remotely managed; the host config file is documentation only.
Ingress lives in Cloudflare Zero Trust and is changed with the account API
token (`/home/hermes/.secrets/cloudflare.json`). Current backup of the previous
ingress config: `/srv/adventurelog/cloudflared-tunnel-config-backup-*.json`.
