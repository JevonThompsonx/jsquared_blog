import {
  AdventureLogUnavailableError,
  getCollectionSummary,
} from "@/lib/adventurelog/client";
import { listTravelLinksForPost } from "@/server/dal/travel";

const ADVENTURELOG_PUBLIC_URL = "https://travel.jsquaredadventures.com";

type ResolvedLink = {
  key: string;
  targetType: "trip" | "location";
  targetId: string;
  name: string;
  detail: string | null;
};

/**
 * Server component: the AdventureLog trip/location cards for one post.
 * Fail-soft, so a travel outage never takes down the post page.
 */
export async function PostTravelLinks({ postId }: { postId: string }) {
  let links;
  try {
    links = await listTravelLinksForPost(postId);
  } catch (error) {
    console.error("[post travel links] Failed to load links", error);
    return null;
  }

  if (links.length === 0) {
    return null;
  }

  const resolved: ResolvedLink[] = await Promise.all(
    links.map(async (link) => {
      const key = `${link.targetType}:${link.targetId}`;

      if (link.targetType === "trip") {
        try {
          const trip = await getCollectionSummary(link.targetId);
          return {
            key,
            targetType: link.targetType,
            targetId: link.targetId,
            name: link.label ?? trip.name,
            detail: trip.startDate
              ? `${trip.startDate}${
                  trip.endDate && trip.endDate !== trip.startDate
                    ? ` → ${trip.endDate}`
                    : ""
                }`
              : null,
          };
        } catch (error) {
          if (!(error instanceof AdventureLogUnavailableError)) {
            throw error;
          }
          return {
            key,
            targetType: link.targetType,
            targetId: link.targetId,
            name: link.label ?? "Trip",
            detail: null,
          };
        }
      }

      return {
        key,
        targetType: link.targetType,
        targetId: link.targetId,
        name: link.label ?? "Place",
        detail: null,
      };
    }),
  );

  return (
    <section
      aria-label="Travel links"
      className="border-t border-[var(--border)] px-5 py-8 sm:px-10"
    >
      <p className="text-xs font-bold uppercase tracking-[0.22em] text-[var(--accent)]">
        From this trip
      </p>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {resolved.map((link) => (
          <li key={link.key}>
            <a
              className="block rounded-xl border border-[var(--border)] bg-[var(--card-bg)] p-4 transition-colors hover:border-[var(--primary)]"
              href={
                link.targetType === "trip"
                  ? `${ADVENTURELOG_PUBLIC_URL}/collections/${link.targetId}`
                  : `${ADVENTURELOG_PUBLIC_URL}/locations/${link.targetId}`
              }
              rel="noopener noreferrer"
              target="_blank"
            >
              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--accent)]">
                {link.targetType === "trip" ? "Trip" : "Place"}
              </span>
              <span className="mt-1 block font-semibold text-[var(--text-primary)]">
                {link.name}
              </span>
              {link.detail ? (
                <span className="mt-1 block text-sm text-[var(--text-secondary)]">
                  {link.detail}
                </span>
              ) : null}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
