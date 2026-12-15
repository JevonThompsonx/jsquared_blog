import { permanentRedirect } from "next/navigation";

/** The tags index was merged into /explore. */
export default function TagsPage() {
  permanentRedirect("/explore");
}
