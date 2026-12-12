# Decision memo: push notifications (F10 / T8.6)

Status: awaiting owner decision
Date: 2026-12-12
Author: remediation loop (drafted for the owner; not accepted)

## What exists today

- The PWA manifest is partial (`web/src/app/manifest.ts`: icons, screenshots, theme color).
  There is no service worker and no push subscription code.
- Newsletter email already reaches subscribers through Resend (double opt-in,
  `newsletter_subscriptions` consent records).
- The app is Next.js on Vercel with Turso/libSQL, Supabase auth and Upstash Redis.

## Why this needs an owner decision

Push notifications are a consent and product-design decision, not just code. The browser
permission prompt is one-shot and hostile: once a visitor denies it, the site cannot ask
again without them changing browser settings. Deciding *what* to notify about, *when* to ask,
and *where the subscription data lives* belongs to the owner.

## Options

- **A. Do nothing (recommended for now).** Email via the newsletter already covers "new post"
  announcements. Push adds a permission surface, subscription storage, and a sender to
  maintain for a small return.
- **B. Web Push with a service worker, subscriptions stored in Turso.** Add a service worker,
  a `push_subscriptions` table (endpoint + keys + user/consent timestamps), a preferences
  toggle in the account page, and a cron/Vercel route that sends via the Web Push protocol
  (VAPID keys). No Supabase edge function is needed.
- **C. Supabase Edge Function sender.** Same client side as B, but the sender lives in
  Supabase. It adds a second backend and duplicated env/secret handling for little gain.
- **D. In-app only.** A notification bell/feed on the site, no OS-level push.

## What the owner must decide

1. Proceed at all? (A is the default.)
2. If yes: which events (new post, reply to my comment, newsletter only)?
3. When may the permission prompt appear (never on first load; after an explicit toggle)?
4. Store subscriptions in Turso (B) or Supabase (C)?
5. Who owns the VAPID key pair and its rotation?

## Recommendation

Keep A until the newsletter's open/click data shows demand. If push is wanted later, take B:
an explicit account-page toggle, subscriptions in Turso, and a daily send. Do not prompt
anonymous visitors.
