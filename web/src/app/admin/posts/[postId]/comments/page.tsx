import { notFound, redirect } from "next/navigation";
import { z } from "zod";

import { requireAdminSession } from "@/lib/auth/session";

const adminPostCommentsParamsSchema = z.object({
  postId: z.string().trim().min(1).max(128),
});

/**
 * The standalone per-post comments queue was folded into the post detail
 * page. Keep this route as a redirect for existing links and bookmarks.
 */
export default async function AdminPostCommentsPage({
  params,
}: {
  params: Promise<{ postId: string }>;
}) {
  const session = await requireAdminSession();
  if (!session) {
    redirect("/admin");
  }

  const parsedParams = adminPostCommentsParamsSchema.safeParse(await params);
  if (!parsedParams.success) {
    notFound();
  }

  redirect(
    `/admin/posts/${encodeURIComponent(parsedParams.data.postId)}/edit#comments`,
  );
}
