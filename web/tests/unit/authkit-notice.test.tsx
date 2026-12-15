import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AuthKitNotice } from "@/components/auth/authkit-notice";

const screenCases = [
  {
    screen: "sign-in" as const,
    heading: "Sign in",
    action: "/api/auth/login",
  },
  {
    screen: "sign-up" as const,
    heading: "Create an account",
    action: "/api/auth/signup",
  },
  {
    screen: "recovery" as const,
    heading: "Account access",
    action: "/api/auth/login",
  },
];

describe("AuthKitNotice", () => {
  it.each(screenCases)(
    "explains the $screen email one-time code flow without a local password form",
    ({ screen, heading, action }) => {
      const markup = renderToStaticMarkup(<AuthKitNotice screen={screen} />);

      expect(markup).toContain(heading);
      expect(markup).toContain("one-time email code");
      expect(markup).toContain("No password is required");
      expect(markup).toContain("Email codes expire after 10 minutes.");
      expect(markup).toContain(`href="${action}"`);
      expect(markup).not.toContain("<form");
      expect(markup).not.toContain('type="password"');
      expect(markup).not.toContain('name="password"');
    },
  );

  it.each(screenCases)(
    "preserves a safe return path on the $screen hosted AuthKit action",
    ({ screen, action }) => {
      const returnTo = "/bookmarks?view=all#saved";
      const markup = renderToStaticMarkup(
        <AuthKitNotice returnTo={returnTo} screen={screen} />,
      );

      expect(markup).toContain(
        `href="${action}?returnTo=${encodeURIComponent(returnTo)}"`,
      );
    },
  );

  it.each(screenCases)(
    "drops a hostile return path on the $screen hosted AuthKit action",
    ({ screen, action }) => {
      const markup = renderToStaticMarkup(
        <AuthKitNotice returnTo="//evil.example/path" screen={screen} />,
      );

      expect(markup).toContain(`href="${action}"`);
      expect(markup).not.toContain("evil.example");
    },
  );

  it("renders a fixed role=alert message for a known callback error", () => {
    const markup = renderToStaticMarkup(
      <AuthKitNotice error="identity_conflict" screen="sign-in" />,
    );

    expect(markup).toContain('role="alert"');
    expect(markup).toContain(
      "This sign-in identity is already linked to another account. Contact support for help.",
    );
    expect(markup).not.toContain("identity_conflict");
  });

  it("does not reflect hostile callback error input", () => {
    const markup = renderToStaticMarkup(
      <AuthKitNotice
        error="<script>alert(1)</script>"
        returnTo="//evil.example"
        screen="sign-in"
      />,
    );

    expect(markup).not.toContain('role="alert"');
    expect(markup).not.toContain("<script>");
    expect(markup).not.toContain("evil.example");
  });
});
