import { SITE_URL } from "@/lib/utils";
import {
  buildOrganizationJsonLd,
  buildWebsiteJsonLd,
  serializeJsonLd,
} from "@/lib/structured-data";

const SITE_NAME = "J²Adventures";

/**
 * Site-wide structured data. JSON-LD is valid anywhere in the document, so it
 * lives in the body next to the rest of the app shell.
 */
export function SiteJsonLd(): React.JSX.Element {
  const website = serializeJsonLd(
    buildWebsiteJsonLd({ siteUrl: SITE_URL, name: SITE_NAME }),
  );
  const organization = serializeJsonLd(
    buildOrganizationJsonLd({
      siteUrl: SITE_URL,
      name: SITE_NAME,
      logoUrl: `${SITE_URL}/icon.svg`,
    }),
  );

  return (
    <>
      {/* nosemgrep: typescript.react.security.audit.react-dangerouslysetinnerhtml -- serializeJsonLd escapes < so no </script> injection is possible; values are static site constants. */}
      <script
        dangerouslySetInnerHTML={{ __html: website }}
        type="application/ld+json"
      />
      {/* nosemgrep: typescript.react.security.audit.react-dangerouslysetinnerhtml -- serializeJsonLd escapes < so no </script> injection is possible; values are static site constants. */}
      <script
        dangerouslySetInnerHTML={{ __html: organization }}
        type="application/ld+json"
      />
    </>
  );
}
