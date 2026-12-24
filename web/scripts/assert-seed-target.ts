/**
 * Sample data once reached the live site. Seed scripts may only write to a
 * local SQLite file outside the production directory.
 */
export function assertSeedTarget(
  url: string | undefined = process.env.TURSO_DATABASE_URL,
): void {
  if (!url?.startsWith("file:")) {
    throw new Error("Seed scripts need a file: TURSO_DATABASE_URL.");
  }
  if (/^file:(\/\/)?\/srv\//.test(url)) {
    throw new Error("Refusing to seed the production database.");
  }
}
