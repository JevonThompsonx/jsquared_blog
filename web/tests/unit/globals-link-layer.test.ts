import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

describe("global link styles", () => {
  it("never styles bare links outside a cascade layer", () => {
    // Unlayered rules outrank every Tailwind utility, so a top-level `a {}`
    // silently disables text colors and underlines on all links.
    const css = readFileSync(
      join(process.cwd(), "src/app/globals.css"),
      "utf8",
    );

    expect(css).not.toMatch(/^a\s*[{,:]/m);
    expect(css).toMatch(/@layer base \{\s*a \{/);
  });
});
