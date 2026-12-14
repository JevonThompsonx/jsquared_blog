#!/usr/bin/env node
/**
 * Assemble a self-contained Node release from `next build` output.
 *
 * Usage:
 *   node scripts/package-standalone.mjs /path/to/release
 *
 * Next's `output: "standalone"` copies traced production dependencies under
 * `.next/standalone/node_modules/.pnpm` but does not create top-level links for
 * packages loaded dynamically at runtime (sharp for image optimization and
 * @libsql/client for the database). Without those links the release only works
 * on a machine that also has the workspace `node_modules` — which the server
 * does not. This script recreates the links with paths relative to the release,
 * then copies static assets and `public/`.
 */
import { cp, mkdir, readdir, rm, stat, symlink } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import process from "node:process";

const outputArg = process.argv[2];

if (!outputArg) {
  console.error("Usage: node scripts/package-standalone.mjs <output-dir>");
  process.exit(1);
}

const outputDir = path.resolve(outputArg);
const webRoot = process.cwd();
const filesystemRoot = path.parse(outputDir).root;

// This script deletes the output directory first. Refuse anything that could
// plausibly be the repo, the release root, home, or a filesystem root.
const forbidden = new Set([
  filesystemRoot,
  os.homedir(),
  webRoot,
  path.join(webRoot, ".."),
  "/srv/blog",
  "/srv/blog/shared",
  "/srv/blog/releases",
]);
if (
  forbidden.has(outputDir) ||
  webRoot === outputDir ||
  webRoot.startsWith(`${outputDir}${path.sep}`) ||
  outputDir.length < 5
) {
  console.error(`Refusing to remove unsafe output directory: ${outputDir}`);
  process.exit(1);
}
const standalone = path.join(webRoot, ".next", "standalone");
const appDir = path.join(standalone, "web");
const releaseAppDir = path.join(outputDir, "web");
const standaloneStore = path.join(standalone, "node_modules", ".pnpm");
const workspaceStore = path.join(webRoot, "..", "node_modules", ".pnpm");

async function findPackageInStore(store, prefix) {
  const entries = (await readdir(store))
    .filter((entry) => entry.startsWith(prefix))
    // Prefer the shortest match: peer-variant dirs append `_<peer>@<version>`,
    // so the plain versioned name sorts first deterministically.
    .sort((a, b) => a.length - b.length || a.localeCompare(b));
  const packageName = prefix.replace(/\+/g, "/").replace(/@$/, "");

  for (const entry of entries) {
    const candidate = path.join(store, entry, "node_modules", packageName);
    const entryStat = await stat(candidate).catch(() => null);
    if (entryStat?.isDirectory()) return candidate;
  }

  return null;
}

async function findPnpmPackage(prefix) {
  const found = await findPackageInStore(standaloneStore, prefix);
  if (!found) {
    throw new Error(`Cannot find ${prefix} in ${standaloneStore}`);
  }
  return found;
}

async function linkRuntimePackage(packageName, relativeTarget) {
  const targetDir = path.join(releaseAppDir, "node_modules", packageName);
  await mkdir(path.dirname(targetDir), { recursive: true });
  await rm(targetDir, { recursive: true, force: true });

  const linkTarget = path.relative(
    path.dirname(targetDir),
    path.join(outputDir, relativeTarget),
  );
  await symlink(linkTarget, targetDir, "dir");
}

/**
 * Node resolves a package's own imports from its real location inside the
 * pnpm store, so a store package that imports a peer needs pnpm's hoisted
 * `node_modules/.pnpm/node_modules` link. Next's tracing does not always copy
 * it (drizzle-orm/libsql imports @libsql/client and failed without it), so
 * recreate the link when the hoisted directory is present.
 */
async function linkHoistedPackage(packageName, relativeTarget) {
  const hoistedDir = path.join(
    outputDir,
    "node_modules",
    ".pnpm",
    "node_modules",
  );
  const existing = await stat(path.join(hoistedDir, packageName)).catch(
    () => null,
  );
  if (existing) return;

  const targetDir = path.join(hoistedDir, packageName);
  await mkdir(path.dirname(targetDir), { recursive: true });
  await rm(targetDir, { recursive: true, force: true });
  const linkTarget = path.relative(
    path.dirname(targetDir),
    path.join(outputDir, relativeTarget),
  );
  await symlink(linkTarget, targetDir, "dir");
}

/**
 * Next's tracing can drop optional native dependencies, so libsql's platform
 * binary may be missing from the release store. Copy it from the workspace
 * store (where the builder installed it) and expose it through pnpm's hoisted
 * directory so `libsql` can resolve it.
 */
function libsqlNativePackageName() {
  if (process.platform !== "linux") return null;
  const libc = process.report?.getReport?.().header?.glibcVersionRuntime
    ? "gnu"
    : "musl";
  return `@libsql/linux-${process.arch}-${libc}`;
}

async function linkStorePackage(packageName) {
  const prefix = `${packageName.replace("/", "+")}@`;
  const source = await findPackageInStore(workspaceStore, prefix);
  if (!source) return false;

  const relative = path.relative(workspaceStore, source);
  const destination = path.join(outputDir, "node_modules", ".pnpm", relative);
  const existing = await stat(destination).catch(() => null);
  if (!existing) {
    await mkdir(path.dirname(destination), { recursive: true });
    await cp(source, destination, { recursive: true, verbatimSymlinks: true });
  }

  await linkHoistedPackage(
    packageName,
    path.join("node_modules", ".pnpm", relative),
  );
  return true;
}

await rm(outputDir, { recursive: true, force: true });
await mkdir(outputDir, { recursive: true });

await cp(standalone, outputDir, { recursive: true, verbatimSymlinks: true });
await cp(
  path.join(webRoot, ".next", "static"),
  path.join(releaseAppDir, ".next", "static"),
  {
    recursive: true,
  },
);
await cp(path.join(webRoot, "public"), path.join(releaseAppDir, "public"), {
  recursive: true,
});

// Migrations and their runner must travel with the release: the deploy script
// applies and verifies them before switching the `current` symlink.
await cp(path.join(webRoot, "drizzle"), path.join(releaseAppDir, "drizzle"), {
  recursive: true,
});
const releaseScriptsDir = path.join(releaseAppDir, "scripts");
const migrationScripts = [
  "migrate-database.mjs",
  "verify-schema.mjs",
  "reconcile-migration-ledger.mjs",
];
await mkdir(releaseScriptsDir, { recursive: true });
for (const name of migrationScripts) {
  await cp(
    path.join(webRoot, "scripts", name),
    path.join(releaseScriptsDir, name),
  );
}

// Never ship local/test environment files. Runtime values come from the
// systemd EnvironmentFile; stale test values only cause surprises.
for (const name of [
  ".env",
  ".env.local",
  ".env.test.local",
  ".dev.vars",
  ".env.example",
]) {
  await rm(path.join(releaseAppDir, name), { force: true });
}

const sharpDir = await findPnpmPackage("sharp@");
const libsqlClientDir = await findPnpmPackage("@libsql+client@");
const libsqlCoreDir = await findPnpmPackage("@libsql+core@");
const drizzleOrmDir = await findPnpmPackage("drizzle-orm@");
const authkitNextjsDir = await findPnpmPackage("@workos-inc+authkit-nextjs@");
const workosNodeDir = await findPnpmPackage("@workos-inc+node@");

await linkRuntimePackage("sharp", path.relative(standalone, sharpDir));
await linkRuntimePackage(
  "@libsql/client",
  path.relative(standalone, libsqlClientDir),
);
await linkHoistedPackage(
  "@libsql/client",
  path.relative(standalone, libsqlClientDir),
);
const libsqlNative = libsqlNativePackageName();
if (libsqlNative) {
  await linkStorePackage(libsqlNative);
}
await linkRuntimePackage(
  "@libsql/core",
  path.relative(standalone, libsqlCoreDir),
);
await linkRuntimePackage(
  "drizzle-orm",
  path.relative(standalone, drizzleOrmDir),
);
await linkRuntimePackage(
  "@workos-inc/authkit-nextjs",
  path.relative(standalone, authkitNextjsDir),
);
await linkRuntimePackage(
  "@workos-inc/node",
  path.relative(standalone, workosNodeDir),
);

async function assertDirectory(target) {
  const entry = await stat(target).catch(() => null);
  if (!entry?.isDirectory()) {
    throw new Error(`Release is missing required directory: ${target}`);
  }
}

async function verifyRelease() {
  await assertDirectory(
    path.join(releaseAppDir, "node_modules", "drizzle-orm"),
  );
  await assertDirectory(path.join(releaseAppDir, "drizzle"));
  await stat(
    path.join(releaseAppDir, "drizzle", "meta", "_journal.json"),
  ).catch(() => {
    throw new Error("Release is missing drizzle/meta/_journal.json");
  });
  for (const name of migrationScripts) {
    await stat(path.join(releaseScriptsDir, name)).catch(() => {
      throw new Error(`Release is missing scripts/${name}`);
    });
  }
}

await verifyRelease();

console.log(`Release assembled at ${outputDir}`);
console.log(`  app:    ${releaseAppDir}`);
console.log(`  sharp:  ${sharpDir}`);
console.log(`  libsql: ${libsqlClientDir}`);
console.log(`  drizzle-orm: ${drizzleOrmDir}`);
console.log(`  authkit: ${authkitNextjsDir}`);
console.log(`  workos: ${workosNodeDir}`);
