import { redirect } from "next/navigation";

export default function SeasonsRedirect() {
  redirect("/admin/organize?tab=seasons");
}
