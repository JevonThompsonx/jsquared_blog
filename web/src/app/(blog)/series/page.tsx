import { permanentRedirect } from "next/navigation";

/** The series index was merged into /explore. */
export default function SeriesPage() {
  permanentRedirect("/explore");
}
