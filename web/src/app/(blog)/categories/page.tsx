import { permanentRedirect } from "next/navigation";

/** The categories index was merged into /explore. */
export default function CategoriesPage() {
  permanentRedirect("/explore");
}
