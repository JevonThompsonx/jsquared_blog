import { afterEach, describe, expect, it, vi } from "vitest";

const redirectError = new Error("NEXT_REDIRECT");
const permanentRedirectMock = vi.hoisted(() =>
  vi.fn(() => {
    throw redirectError;
  }),
);

vi.mock("next/navigation", () => ({
  permanentRedirect: permanentRedirectMock,
}));

import ForgotPasswordPage from "@/app/(public-auth)/forgot-password/page";
import ResetPasswordPage from "@/app/(public-auth)/reset-password/page";
import VerifyEmailPage from "@/app/(public-auth)/verify-email/page";
import CookiesPage from "@/app/(blog)/cookies/page";

describe("retired route redirect stubs", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    ["forgot-password", ForgotPasswordPage, "/login"],
    ["reset-password", ResetPasswordPage, "/login"],
    ["verify-email", VerifyEmailPage, "/login"],
    ["cookies", CookiesPage, "/privacy#cookies"],
  ])("308-redirects /%s to %s", (_route, Page, target) => {
    expect(() => Page()).toThrow(redirectError);
    expect(permanentRedirectMock).toHaveBeenCalledWith(target);
  });
});
