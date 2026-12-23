# Decision memo: consent banner (T3.2)

Status: approved 2026-12-15 (owner answered all seven questions); implemented 2026-12-23
Date: 2026-12-13
Author: remediation loop (drafted for the owner; not accepted)

## Owner decisions (2026-12-15)

1. Theme: **essential** - no banner gate.
2. View counting: **drop it entirely** - remove the view cookie/sessionStorage with the feature.
3. Sentry: **gate all client error monitoring**; replay stays gated too.
4. Maps and embeds: **the click-to-load facade always works**; the banner category only controls automatic loading.
5. Consent record: **localStorage only**.
6. Expiry: **6 months**, then re-ask.
7. Categories: **three** - analytics, error monitoring, embeds and maps.

## Owner decision already made

2026-12-13: a full consent banner, opt-in before non-essential storage or third-party
requests. This memo turns that decision into a concrete scope, because several
classifications change what readers see and only the owner can settle them.

## What the site does today (verified in code)

| Surface | Where | What leaves/stays in the browser | Current gate |
| --- | --- | --- | --- |
| Plausible analytics | `web/src/app/layout.tsx:96-108` | `plausible.io` script + page events; cookieless | none (always in production) |
| Sentry error monitoring | `web/src/lib/sentry-client.ts`, `web/src/lib/sentry-replay.ts` | error/trace payloads to `sentry.io`; replay only on `/admin`, `/account`, `/preview` | none for errors |
| Theme | `web/src/components/theme/theme-provider.tsx:47-49` | cookie `j2_theme` (1 year) + localStorage `j2adventures_theme_mode` / `_look_light` / `_look_dark` | set by the reader's own action |
| View counting | `web/src/app/api/posts/[postId]/view/route.ts` | first-party cookie `j2-viewer-id` (8 h), `j2-viewed-post-*`, sessionStorage `j2-viewed-post:<id>` | none |
| Map tiles | `web/src/components/blog/world-map.tsx:118`, `post-map.tsx:50` | requests to `tiles.stadiamaps.com` / `fonts.stadiamaps.com` with the reader's IP | none |
| Spotify embed | `web/src/components/blog/post-song-metadata.tsx:52` | iframe to `open.spotify.com` (Spotify's own cookies) | none |
| YouTube/Vimeo embed | `web/src/lib/video-embed.ts` renderer | iframe to `youtube-nocookie.com` / `player.vimeo.com` | none |
| Sign-in | WorkOS AuthKit | `wos-session` etc. | essential |
| Preview links | `j2_preview_*` | 30 min | essential |

## Proposed scope (needs owner sign-off)

### Essential - no consent required

- WorkOS sign-in and CSRF cookies, the preview cookie, the admin flash.
- Theme preference. It is first-party, set only by the reader's own action, carries no
  identifier and is needed for the feature they asked for. Treating it as non-essential
  would mean dark-mode readers get a flash of the other theme on every visit until they
  click a banner.

### Optional categories (opt-in, default off)

- **Analytics** - Plausible script. View counting is dropped entirely per the 2026-12-15
  decision, so its cookie and sessionStorage are removed with the feature.
- **Error monitoring** - the client Sentry SDK on public pages (server-side error capture
  is unaffected: no browser storage is involved).
- **Embeds and maps** - Stadia map tiles, Spotify, YouTube/Vimeo iframes.

## Proposed implementation

1. `web/src/lib/consent.ts` - versioned record in `localStorage` (`j2_consent`:
   `{ version, analytics, errorMonitoring, embeds, decidedAt }`), parse/validate/expire
   (proposed 6 months), and a default "undecided" that grants nothing optional.
2. `web/src/components/consent/consent-provider.tsx` - React context plus a
   `useConsent()` hook; reads the record on mount, exposes grant/reject/save.
3. `web/src/components/consent/consent-banner.tsx` - bottom banner with **Accept all**,
   **Reject non-essential** and **Manage preferences** (three toggles). Both primary
   buttons have equal visual weight (the repo's own scope rule forbids dark patterns).
   A "Cookie settings" footer link reopens it.
4. Gate the existing code paths:
   - move the Plausible `<Script>` out of the server layout into a consent-aware client
     component;
   - initialize client Sentry only when error-monitoring consent exists (keep server
     Sentry as is);
   - render map tiles and media iframes behind a click-to-load facade that shows the
     destination host, and load them automatically only when the matching consent exists.
5. Update `/privacy` and `/cookies`: both currently state that no consent banner exists
   (`privacy/page.tsx:198-201`, cookies page), and the consent record itself must be listed.
6. Tests: consent store (defaults, parse, version bump, expiry, corrupt value), banner
   (renders undecided, accept/reject persists, preferences save, reopen from the footer),
   and gating (Plausible/Sentry/map/iframe absent without consent, present with it).

## What the owner must decide

1. Theme: essential (recommended) or gated behind the banner?
2. View counting: keep it under **Analytics**, or drop it entirely? It is first-party and
   anonymous, but it is still tracking-ish.
3. Sentry: gate client error monitoring entirely (recommended, matches the decision), or
   keep error-only capture as legitimate interest and gate only replay (already gated)?
4. Maps and embeds: is an explicit reader action ("Load map", click-to-play) enough, or must
   they wait for the banner category? Recommended: the facade always works on click, and the
   banner category only controls whether they load automatically.
5. Consent record: localStorage only (recommended; all gated code is client-side) or also a
   cookie so the server can read it?
6. Expiry: re-ask after 6 months (recommended), 12 months, or never?
7. Categories: the three above, or merge embeds and analytics into one "optional" switch?

Once these are answered, implementation is a separate loop item under this one.
