import { SITE_URL } from "@/lib/utils";
import { listAllPublishedPosts } from "@/server/queries/posts";
import { buildRssXml, createRssResponse } from "@/server/feeds/rss";

export async function GET() {
  try {
    const posts = await listAllPublishedPosts();

    return createRssResponse(
      buildRssXml({
        title: "J²Adventures",
        description: "Travel stories and adventures from J²Adventures.",
        siteUrl: SITE_URL,
        selfUrl: `${SITE_URL}/feed.xml`,
        posts,
      }),
    );
  } catch (error) {
    console.error(
      "[feed.xml] Failed to list published posts:",
      (error as Error).message,
    );
    return createRssResponse(
      buildRssXml({
        title: "J²Adventures",
        description: "Travel stories and adventures from J²Adventures.",
        siteUrl: SITE_URL,
        selfUrl: `${SITE_URL}/feed.xml`,
        posts: [],
      }),
    );
    // Do not serve an empty 200 feed on failure: readers would treat it as
    // "no posts" and may drop the existing items. 503 keeps the last good copy.
    return new Response("Feed temporarily unavailable", {
      status: 503,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Retry-After": "300",
      },
    });
  }
}
