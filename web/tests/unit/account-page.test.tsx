import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const accountSettingsProps: Array<Record<string, unknown>> = [];

vi.mock("@/app/account/account-settings", () => ({
  AccountSettings: (props: Record<string, unknown>) => {
    accountSettingsProps.push(props);
    return createElement(
      "div",
      { "data-testid": "account-settings" },
      "Account settings shell",
    );
  },
}));

import AccountPage, { dynamic, metadata } from "@/app/account/page";

describe("AccountPage", () => {
  it("keeps the route dynamic and exposes account settings metadata", () => {
    expect(dynamic).toBe("force-dynamic");
    expect(metadata.title).toBe("Account Settings");
  });

  it("renders the account settings shell with the settings tab by default", async () => {
    const markup = renderToStaticMarkup(await AccountPage());

    expect(markup).toContain('data-testid="account-settings"');
    expect(markup).toContain("Account settings shell");
    expect(accountSettingsProps.at(-1)).toEqual({ initialTab: "settings" });
  });

  it("opens the Saved tab when ?tab=saved is requested", async () => {
    const markup = renderToStaticMarkup(
      await AccountPage({
        searchParams: Promise.resolve({ tab: "saved" }),
      }),
    );

    expect(markup).toContain('data-testid="account-settings"');
    expect(accountSettingsProps.at(-1)).toEqual({ initialTab: "saved" });
  });
});
