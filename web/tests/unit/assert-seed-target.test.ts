import { describe, expect, it } from "vitest";

import { assertSeedTarget } from "../../scripts/assert-seed-target";

describe("assertSeedTarget", () => {
  it("allows a local file", () => {
    expect(() => assertSeedTarget("file:/tmp/dev.db")).not.toThrow();
    expect(() => assertSeedTarget("file:./local.db")).not.toThrow();
  });

  it.each([
    "",
    "libsql://blog.example.test",
    "file:/srv/blog/shared/blog.db",
    "file:///srv/blog/shared/blog.db",
  ])("refuses %s", (url) => {
    expect(() => assertSeedTarget(url)).toThrow();
  });
});
