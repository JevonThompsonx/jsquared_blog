# Assessment: AdventureLog integrations

Date: 2026-12-14
Status: advice only - no integration below is implemented except Immich.

This records the *worth* of each integration for this setup, so a later session
does not have to re-derive it. Architecture: [`docs/ADVENTURELOG-INTEGRATION.md`](../ADVENTURELOG-INTEGRATION.md).
Operations: [`docs/runbooks/adventurelog.md`](../runbooks/adventurelog.md).

## How the pieces relate

AdventureLog is the private planner: trips, days, stops, lodging, transport,
notes, checklists, visits and media. The blog is the publishing surface: it
shows only what an admin publishes in `travel_published_trips`, and the
wishlist sync mirrors a narrow, field-owned slice (`visited`, `visitedYear`,
coordinates in; `name`, `description` out). Integrations belong to
AdventureLog unless they change that published slice.

AdventureLog v0.14 exposes these integration surfaces (verified in the running
container: `integrations/views/{immich,strava,endurain,wanderer}.py`, plus the
settings in `.env.example`): Immich, Strava, Endurain, Wanderer, Google Maps,
S3-compatible media, SMTP, Umami, and the MCP server.

Rubric: **value** to the owner, **blog synergy**, **privacy**, **effort**,
**maintenance**. Each is rated high / medium / low.

## Scores

| Integration | Value | Blog synergy | Privacy | Effort | Maintenance | Worth |
| --- | --- | --- | --- | --- | --- | --- |
| Immich photo linking | high | medium | medium | low | low | **Keep - already configured** |
| Walking/hiking via GPX/FIT upload | high | high | high | low | low | **Do first** |
| Strava | medium | medium | low | low | medium | **Only if you already use Strava** |
| Endurain (self-hosted fitness) | medium | medium | high | medium | medium | **Better privacy alternative to Strava** |
| SMTP (invites, resets) | medium | low | medium | low | low | **Add before inviting companions** |
| Wanderer (trail database) | low-medium | medium | high | medium | medium | Optional, hikes only |
| Google Maps / CARTO keys | low | low | medium | low | low | Skip for now |
| S3/R2 media storage | low | low | medium | medium | low | Skip (local volume + restic) |
| Umami analytics | low | low | medium | low | low | Skip |
| MCP server | high | low | medium | low | low | **Keep - registered in OpenCode** |

## Walking and activity tracking

What AdventureLog already supports: activities and trails with GPX/FIT/TCX/KML/KMZ
imports, visits attached to locations, and a day-by-day plan. So the shortest
useful path needs no new service:

1. Record a walk with any app or watch and export the GPX/FIT.
2. Upload it to AdventureLog as a trail/activity.
3. Log a visit at the place you walked.
4. The wishlist sync pulls `visited` and `visitedYear` into the blog.

That is real value with zero new infrastructure, and it keeps precise GPS data
private (the blog only receives the visited flag and year).

If you want it automatic:

- **Strava** is the convenient option. AdventureLog has a native Strava
  integration (OAuth client id/secret in its env). It imports activities, but
  the data lives in a third party, and Strava's API terms constrain what can be
  stored and shown. Good if you already use Strava.
- **Endurain** is the self-hosted alternative and AdventureLog also supports it.
  Better privacy, but it is another service and database to run and back up.
  Good if you want walking data to stay on your own fleet.

Blog interplay: keep raw tracks and exact coordinates private. If walking data
should appear publicly, publish only derived numbers (distance, duration, days)
on a trip page, not the track. That is a later feature, not a launch one.

## Recommendation order

1. Walking via GPX/FIT upload - immediate value, no new service.
2. SMTP before inviting companions, so invites and password resets can be sent.
3. Strava *or* Endurain, depending on whether you value convenience or privacy.
4. Wanderer only if trail/hike planning becomes common.
5. Skip S3, Umami and the map keys until a concrete need appears.

Immich is already configured for the admin user; its only remaining check is
linking a photo to a place end to end.
