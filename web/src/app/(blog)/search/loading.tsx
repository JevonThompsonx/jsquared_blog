import { PageHeroSkeleton } from "@/components/blog/page-hero";
import { PostCardSkeleton } from "@/components/blog/post-card-skeleton";

export default function SearchLoading() {
  return (
    <main id="main-content" style={{ background: "var(--background)" }}>
      <PageHeroSkeleton>
        <div className="mt-6 h-12 w-full max-w-2xl rounded-2xl bg-[var(--accent-soft)]" />
      </PageHeroSkeleton>

      <div className="container mx-auto grid grid-cols-1 gap-8 p-4 auto-rows-[minmax(300px,auto)] sm:grid-cols-2 sm:p-6 md:grid-cols-2 lg:grid-cols-3 lg:p-8 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <PostCardSkeleton key={i} wide={i === 0} />
        ))}
      </div>
    </main>
  );
}
