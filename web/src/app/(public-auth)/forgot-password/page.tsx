import { permanentRedirect } from "next/navigation";

/** Retired local form; AuthKit email codes are handled from /login. */
export default function ForgotPasswordPage() {
  permanentRedirect("/login");
}
