/**
 * Warm up the two heavy asset origins before the first image/tile request:
 * Cloudinary (post and profile images) and Stadia Maps (map tiles).
 * React hoists these <link> elements into the document head.
 */
export function ResourceHints() {
  return (
    <>
      <link href="https://res.cloudinary.com" rel="preconnect" />
      <link href="https://tiles.stadiamaps.com" rel="preconnect" />
    </>
  );
}
