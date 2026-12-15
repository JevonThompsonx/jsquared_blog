import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { updateAdminPostAction } from "@/app/admin/actions";
import { AdminCommentsPanel } from "@/components/admin/admin-comments-panel";
import { PostEditorForm } from "@/components/admin/post-editor-form";
import { requireAdminSession } from "@/lib/auth/session";
import { getPostHref } from "@/lib/utils";
import {
  getAdminEditablePostById,
  listAllAdminTags,
} from "@/server/dal/admin-posts";
import { listAllSeries } from "@/server/dal/series";
import { getAdminDashboardMetadata } from "@/server/queries/admin-dashboard";

type EditPostPageProps = {
  params: Promise<{ postId: string }>;
  searchParams?: Promise<{ saved?: string; cloned?: string }>;
};

export default async function AdminEditPostPage({
  params,
  searchParams,
}: EditPostPageProps) {
  const session = await requireAdminSession();
  if (session?.user?.role !== "admin") {
    redirect("/admin");
  }

  const { postId } = await params;
  const post = await getAdminEditablePostById(postId);

  if (!post) {
    notFound();
  }

  const [metadata, allSeries, allTags] = await Promise.all([
    getAdminDashboardMetadata(),
    listAllSeries(),
    listAllAdminTags(),
  ]);

  const flags = searchParams ? await searchParams : {};

  return (
    <main
      id="main-content"
      className="px-4 pb-12 pt-6 sm:px-6 lg:px-8"
      style={{ background: "var(--background)" }}
    >
      <section className="container mx-auto max-w-[min(92rem,calc(100vw-2rem))]">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[var(--accent)]">
              Admin · Posts
            </p>
            <h1 className="mt-1 text-3xl font-bold text-[var(--text-primary)]">
              Edit post
            </h1>
          </div>
          <div className="flex flex-wrap gap-3">
            {post.status === "published" ? (
              <Link
                className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
                href={getPostHref({
                  id: post.id,
                  title: post.title,
                  slug: post.slug,
                })}
              >
                View live
              </Link>
            ) : null}
            <Link
              className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
              href="/admin"
            >
              ← Posts
            </Link>
          </div>
        </div>

        {flags.saved ? (
          <div
            className="mb-6 rounded-2xl border border-[var(--color-success-soft-border)] bg-[var(--color-success-soft-bg)] px-4 py-3 text-sm text-[var(--color-success-text)]"
            role="status"
          >
            Post saved successfully.
          </div>
        ) : null}

        {flags.cloned ? (
          <div
            className="mb-6 rounded-2xl border border-[var(--color-success-soft-border)] bg-[var(--color-success-soft-bg)] px-4 py-3 text-sm text-[var(--color-success-text)]"
            role="status"
          >
            Draft clone created. You are editing the clone.
          </div>
        ) : null}

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-5 shadow-xl sm:p-8">
          <PostEditorForm
            action={updateAdminPostAction.bind(null, post.id)}
            allSeries={allSeries}
            allTags={allTags}
            categories={metadata?.categories ?? []}
            mode="edit"
            post={post}
            returnTo="/admin"
          />
        </div>

        <section
          aria-labelledby="comments-heading"
          className="mt-8"
          id="comments"
        >
          <div className="mb-4">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[var(--accent)]">
              Moderation
            </p>
            <h2
              className="mt-1 text-2xl font-semibold text-[var(--text-primary)]"
              id="comments-heading"
            >
              Comments
            </h2>
          </div>
          <AdminCommentsPanel postId={post.id} />
        </section>
      </section>
    </main>
  );
}
