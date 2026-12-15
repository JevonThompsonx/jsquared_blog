"use client";

import { AuthKitProvider } from "@workos-inc/authkit-nextjs/components";

import { NextThemeProvider } from "@/components/theme/theme-provider";
import { UserThemeSync } from "@/components/providers/user-theme-sync";
import { NavigationScrollFix } from "@/components/providers/navigation-scroll-fix";
import type { ThemeCookie } from "@/lib/theme";

export function AppProviders({
  children,
  initialThemePreference,
  nonce,
}: {
  children: React.ReactNode;
  initialThemePreference?: ThemeCookie;
  nonce?: string;
}) {
  return (
    <AuthKitProvider>
      <NextThemeProvider
        initialPreference={initialThemePreference}
        nonce={nonce}
      >
        <UserThemeSync />
        <NavigationScrollFix />
        {children}
      </NextThemeProvider>
    </AuthKitProvider>
  );
}
