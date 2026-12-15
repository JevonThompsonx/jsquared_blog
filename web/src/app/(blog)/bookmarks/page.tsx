import { permanentRedirect } from "next/navigation";

/** Bookmarks now live in the Saved tab on /account. */
export default function BookmarksPage() {
  permanentRedirect("/account?tab=saved");
}
