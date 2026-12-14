import { redirect } from "next/navigation";

export default function TagsRedirect() {
  redirect("/admin/organize?tab=tags");
}
