# AdventureLog operations (templetonbak)

Self-hosted travel planner behind the blog's travel integration. Architecture
and decisions: [`docs/ADVENTURELOG-INTEGRATION.md`](../ADVENTURELOG-INTEGRATION.md).
Integration worth: [`docs/decisions/2026-12-14-adventurelog-integrations.md`](../decisions/2026-12-14-adventurelog-integrations.md).
Deployable artifacts: [`deploy/adventurelog/`](../../deploy/adventurelog/).
Work ledger: [`docs/reviews/2026-12-14-adventurelog-loop-log.md`](../reviews/2026-12-14-adventurelog-loop-log.md).

## Current state (2026-12-14)

| Area | State |
| --- | --- |
| AdventureLog stack + tunnel + backups | Live, healthy |
| WorkOS OIDC sign-in | Configured; owner signed in |
| Immich | Integration saved and validated; the blog admin can pick Immich photos into posts and wishlist entries (copied into local media as WebP). Linking a photo inside AdventureLog's own UI remains an owner action. |
| MCP | Running; registered in OpenCode; T3 optional |
| Wishlist sync | Running manually; applied and converged (9 unchanged) |
| Automated sync | **None by decision** - the owner runs it on request |
| Offline reading in the blog PWA | Live in release `20261214T204313` (commit `1d8715a`): IndexedDB cache + offline shell, service worker v5 |
| Admin cleanup + public site trim | Admin cleanup/site trim deployed in release `20261215T033939` (merge commit `59dd59d`); authenticated e2e/T4.10 follow-up deployed in release `20261215T055901` (commit `f74fdc6`); unit/type/lint green (235 files / 1,891 tests); local e2e 68 passed / 1 skipped (T4.10 complete; only hosted AuthKit remote smoke skipped) |

## Topology

| Piece | Where |
| --- | --- |
| App (AIO: nginx + SvelteKit + Django) | Docker `adventurelog`, `127.0.0.1:8015` |
| Database | Docker `adventurelog-db`, PostGIS 16-3.5, volume `adventurelog_postgres_data` |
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

## Signing in

AdventureLog has its own login, separate from the blog's WorkOS session.

- Bootstrap admin: username `admin`, password `DJANGO_ADMIN_PASSWORD` in
  `/srv/adventurelog/.env` (read it with `grep`; never copy it into a report).
- WorkOS SSO button: `/accounts/oidc/workos/login/`. It only signs in an
  existing AdventureLog account that has been linked; registration is disabled
  (`DISABLE_REGISTRATION=True`) and public access is off
  (`ALLOW_PUBLIC_ACCESS=False`).
- Link WorkOS from **Settings → Security → Launch Account Connections**.
- Invite companions from the Django admin at `/admin/`.

## Secrets and key inventory

Never print or commit these values.

| File | Mode | Purpose |
| --- | --- | --- |
| `/srv/adventurelog/.env` | 600 hermes | instance secrets, admin bootstrap password |
| `/srv/adventurelog/blog-integration.key` | 600 hermes | blog API key (`al_…`, full account access) |
| `/srv/adventurelog/keys/opencode-mcp.key` | 600 hermes | OpenCode MCP key |
| `/srv/adventurelog/keys/t3-mcp.key` | 600 hermes | T3 MCP key (not registered) |
| `/srv/adventurelog/workos-connect.json` | 600 hermes | WorkOS Connect application metadata |
| `/srv/adventurelog/workos-connect-secret.json` | 600 hermes | WorkOS client secret |
| `/srv/blog/shared/.env` | 600 blog | blog runtime: `ADVENTURELOG_BASE_URL`, `ADVENTURELOG_API_KEY`, and the non-secret public `ADVENTURELOG_ORIGIN` (Django rejects `DELETE` without a matching Origin) |

AdventureLog has no read-only API keys (v0.14). One key per client; revoke and
recreate if one leaks. Keys are listed in AdventureLog under
**Settings → Security**.

## Identity

- WorkOS Connect exposes OIDC discovery at
  `WORKOS_ISSUER/.well-known/openid-configuration`.
- Connect application `AdventureLog`: client `client_01M9STJYQXSWPEWVW19JV4T1WF`,
  redirect `https://travel.jsquaredadventures.com/accounts/oidc/workos/login/callback/`.
- allauth social app: `provider=openid_connect`, `provider_id=workos`,
  `server_url=<WORKOS_ISSUER>`.

## MCP

`adventurelog-mcp` runs on loopback `8017` with `MCP_ALLOW_DESTRUCTIVE=false`.
Each client sends its own AdventureLog API key.

- OpenCode: `mcp.servers.adventurelog` in `~/.config/opencode/opencode.json`,
  header `Authorization: Bearer {file:adventurelog-opencode.key}`.
- T3: not registered. If wanted, enter `/srv/adventurelog/keys/t3-mcp.key` in
  T3's MCP settings; the key must not be pasted into a chat transcript.

## Wishlist sync - running it by hand

There is deliberately **no automation**: no T3 task, no cron, no systemd timer.
Run it when the owner asks.

Source (repo): `web/src/lib/adventurelog/wishlist-sync.ts` (rules) and
`web/scripts/sync-adventurelog-wishlist.ts` (CLI).

Host runner (outside the blog release, so a blog deploy does not replace it):

```text
/srv/blog/shared/adventurelog-sync/
  run-sync.sh          # reads ADVENTURELOG_* from /srv/blog/shared/.env
  sync-bundle.mjs      # esbuild bundle of the CLI
  node_modules -> /srv/blog/current/web/node_modules
```

Dry run (default, writes nothing):

```bash
sudo -u blog /srv/blog/shared/adventurelog-sync/run-sync.sh
```

Apply:

```bash
sudo -u blog /srv/blog/shared/adventurelog-sync/run-sync.sh --apply
```

The output is a JSON summary: `created`, `mapped`, `pulled`, `pushed`,
`seededVisits`, `conflicts`, `missing`, `unchanged`,
`unmappedAdventureLogLocations`, and an `actions` array. A converged run has
`unchanged` equal to the number of wishlist places and every other counter 0.

### Rules the sync enforces

- Identity: `wishlist_places.adventurelog_location_id`; initial match by
  normalized name **within 150 m**, otherwise create.
- AdventureLog owns `visited`, `visitedYear`, coordinates. The blog owns
  `name`, `locationName`, `description` and presentation fields; only `name`
  and `description` are pushed.
- If the blog already marks a place visited and AdventureLog has no visit, the
  sync **creates the visit** instead of clearing the blog flag.
- Unmapped AdventureLog locations are only counted, never imported.
- No automatic deletes: a missing record is flagged.
- Writes use `If-Match`; a `412` re-reads and retries once.

### Rebuilding the runner after a code change

The bundle is not part of the blog release. From `web/`:

```bash
pnpm exec esbuild scripts/sync-adventurelog-wishlist.ts \
  --bundle --platform=node --format=esm \
  --outfile=/tmp/opencode/sync-bundle.mjs \
  --alias:@=./src --external:@libsql/client \
  --alias:server-only=/tmp/opencode/empty.js \
  --alias:dotenv=/tmp/opencode/dotenv-stub.js
sudo install -m 640 -o blog -g blog /tmp/opencode/sync-bundle.mjs \
  /srv/blog/shared/adventurelog-sync/sync-bundle.mjs
```

`empty.js` is `export {};`; `dotenv-stub.js` exports a no-op `config`.
The bundle keeps `@libsql/client` external and resolves it through the
`node_modules` symlink to the current blog release.

### Troubleshooting

- **A field keeps re-syncing**: the location list serializer omits
  `description`, `visits` and `ETag`; the runner hydrates each location from its
  detail endpoint. Re-check that hydration if upstream changes its serializers.
- **A `412` conflict repeats**: another client is editing the same location;
  re-run after it settles. One retry is intentional.
- **Wrong match**: matching is name + 150 m. Rename one side or fix
  `adventurelog_location_id` by hand (unique index).
- **Missing record**: the AdventureLog location was deleted. The sync never
  deletes the wishlist row; clear the mapping deliberately if that is intended.

## Offline reading in the blog PWA

The blog service worker (`web/public/sw.js`, cache version `v5`) caches the
public offline shell (`/offline.html`, `/offline.js`, `/offline.css`) and always
falls back to it when a navigation fails offline. It still never touches
`/admin`, `/api`, or the other private paths, and it never stores `/trips` or
`/travel` HTML in the HTTP cache.

Open a trip page while online (admin preview or a published trip) to populate
the browser's IndexedDB database `j2-travel-offline` (store `trips`, keyed by
trip slug). The snapshot contains the display-filtered trip (days/stops,
notes/checklists, lodging/transport) and a `fetchedAt` timestamp, with notes
removed when the publish flag hides them, and no costs or reservation numbers.
Offline, `/trips/<slug>` renders from that snapshot with an "Offline — showing
cached trip data" banner including `fetchedAt`; the offline shell at `/travel`
lists saved trips (the online `/travel` index was removed by owner decision on
2026-12-14). When online, the trip page and offline shell show a Refresh action.

Signing out from the blog (or deleting the account) clears the IndexedDB cache
before navigating to `/api/auth/logout`. Clearing browser site data also
removes it. Shared-device caveat: the cache lives in the browser profile until
sign-out or site-data clearing, same as the offline trip data design in the ADR.

To change the offline shell, bump `CACHE_VERSION` in `web/public/sw.js` so
activation drops the old cache. Production only registers the service worker on
HTTPS, so local HTTP testing does not exercise it unless served securely.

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

## Tunnel

The tunnel is remotely managed; the host config file is documentation only.
Ingress lives in Cloudflare Zero Trust and is changed with the account API
token (`/home/hermes/.secrets/cloudflare.json`). Entry:
`travel.jsquaredadventures.com -> http://127.0.0.1:8015`. The previous ingress
config is backed up at
`/srv/adventurelog/cloudflared-tunnel-config-backup-*.json`.

## Known gaps

- Photo linking inside AdventureLog's Immich UI is not exercised end to end.
  The blog's own Immich picker (admin media manager, editor, wishlist) is
  implemented and verified; it needs `IMMICH_URL` and `IMMICH_API_KEY` in the
  blog env. Prefer a dedicated Immich key with only `album.read`, `asset.read`
  and `asset.view`.
- Offline reading is deployed and covered by unit/jsdom/service-worker tests,
  but not yet verified in a real browser with the network disabled.
- No automated wishlist sync by decision; run it manually.
- E2E for the admin cleanup / site trim continuation is verified locally on
  branch `t3/e2e-verification-site-trim` (merged as `3ff91ae`, authenticated
  follow-up merged as `7affcd5`, pushed to `origin/main` and deployed in
  release `20261215T055901` from commit `f74fdc6`): 68 passed / 1 skipped. The
  only skip is the hosted AuthKit signup smoke, which needs a remote HTTPS run
  with `E2E_AUTHKIT_HOSTED_SMOKE=1`. T4.10
  (`web/tests/e2e/admin-editor.spec.ts`) passes; public trim routes, the
  signed-out and signed-in admin shell, wishlist detail page, editor
  `Advanced` disclosure and `Saved` tab passed real-browser spot checks.
  Real-browser planner layout remains unverified. See
  `docs/reviews/2026-12-15-e2e-loop-log.md`.
- The admin cleanup and site trim changes are deployed in release
  `20261215T033939`; the e2e verification and authenticated follow-up are
  deployed in release `20261215T055901`.
