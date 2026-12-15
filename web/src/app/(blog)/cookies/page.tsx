import { permanentRedirect } from "next/navigation";

/** Cookie details were merged into the privacy policy. */
export default function CookiesPage() {
  permanentRedirect("/privacy#cookies");
}
