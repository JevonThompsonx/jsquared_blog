import { htmlToPlainText } from "@/lib/content";
import { getPostDates } from "@/lib/post-dates";
import { buildMetaDescription } from "@/lib/seo";
import { buildBreadcrumbJsonLd, serializeJsonLd } from "@/lib/structured-data";
import { getCanonicalPostUrl, getCategoryHref, SITE_URL } from "@/lib/utils";
import { getPublicAuthorProfileById } from "@/server/dal/profiles";
import { getPublishedPostBySlug } from "@/server/queries/posts";

import { normalizePostSlug } from "./slug";

type PostHeadProps = {
  params: Promise<{ slug: string }>;
};

export default async function Head({ params }: PostHeadProps) {
  const { slug: rawSlug } = await params;
  const slug = normalizePostSlug(rawSlug);

  if (!slug) {
    return null;
  }

  const post = await getPublishedPostBySlug(slug);

  if (!post || post.status !== "published") {
    return null;
  }

  const authorProfile = post.authorId
    ? await getPublicAuthorProfileById(post.authorId)
    : null;
  const canonicalUrl = getCanonicalPostUrl(post);
  const { published: articlePublishedAt, modified: articleModifiedAt } =
    getPostDates(post);
  const imageUrls = [
    post.imageUrl,
    ...post.images.map((image) => image.imageUrl),
  ].filter((value): value is string => Boolean(value));
  const jsonLd = serializeJsonLd({
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: buildMetaDescription({
      excerpt: post.excerpt ? htmlToPlainText(post.excerpt) : null,
      description: htmlToPlainText(post.description),
      fallback: `Read ${post.title} on J²Adventures.`,
    }),
    datePublished: articlePublishedAt,
    dateModified: articleModifiedAt,
    author: {
      "@type": "Person",
      name: authorProfile?.displayName ?? "J²Adventures",
      ...(post.authorId ? { url: `${SITE_URL}/author/${post.authorId}` } : {}),
      ...(authorProfile?.avatarUrl ? { image: authorProfile.avatarUrl } : {}),
    },
    image: imageUrls.length > 0 ? imageUrls : undefined,
    url: canonicalUrl,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": canonicalUrl,
    },
    publisher: {
      "@type": "Organization",
      name: "J²Adventures",
      url: SITE_URL,
      logo: `${SITE_URL}/icon.svg`,
    },
  });

  const breadcrumbJsonLd = serializeJsonLd(
    buildBreadcrumbJsonLd([
      { name: "Home", url: SITE_URL },
      ...(post.category
        ? [
            {
              name: post.category,
              url: `${SITE_URL}${post.categorySlug ? getCategoryHref(post.categorySlug) : "/categories"}`,
            },
          ]
        : []),
      { name: post.title, url: canonicalUrl },
    ]),
  );

  // nosemgrep: typescript.react.security.audit.react-dangerouslysetinnerhtml -- Standard JSON-LD injection pattern. jsonLd is produced by serializeJsonLd() which calls JSON.stringify() (escapes all special chars) then replaces < with \u003c to prevent </script> injection. Content is admin-only structured data, not user input.
  return (
    <>
      <script
        dangerouslySetInnerHTML={{ __html: jsonLd }}
        type="application/ld+json"
      />
      <script
        dangerouslySetInnerHTML={{ __html: breadcrumbJsonLd }}
        type="application/ld+json"
      />
    </>
  );
}
