import type { Route } from "next";

export type AdminNavLink = {
  href: Route;
  label: string;
  description: string;
};

export const adminDashboardHref: Route = "/admin";

export const adminNavLinks: AdminNavLink[] = [
  {
    href: adminDashboardHref,
    label: "Posts",
    description: "Write, edit and publish posts.",
  },
  {
    href: "/admin/travel",
    label: "Travel",
    description: "Plan trips and publish them to the blog.",
  },
  {
    href: "/admin/wishlist",
    label: "Wishlist",
    description: "Manage the saved places behind the wishlist and map.",
  },
  {
    href: "/admin/organize",
    label: "Organize",
    description: "Categories, tags and season labels.",
  },
];
