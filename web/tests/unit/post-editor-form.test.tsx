import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("next/link", () => ({
  default: ({ children }: { children: unknown }) => children,
}));

vi.mock("@/app/admin/actions", () => ({
  clonePost: vi.fn(),
  createPostPreviewLinkAction: vi.fn(),
}));

vi.mock("@/components/admin/combobox-input", () => ({
  ComboboxInput: () => null,
}));

vi.mock("@/components/admin/location-autocomplete", () => ({
  LocationAutocomplete: () => (
    <input name="locationName" aria-label="Location name" />
  ),
}));

vi.mock("@/components/admin/post-media-manager", () => ({
  PostMediaManager: () => null,
}));

vi.mock("@/components/admin/post-rich-text-editor", () => ({
  PostRichTextEditor: () => null,
}));

vi.mock("@/components/admin/series-selector", () => ({
  SeriesSelector: () => <input name="seriesTitle" aria-label="Series title" />,
}));

vi.mock("@/components/admin/tag-multi-select", () => ({
  TagMultiSelect: () => null,
}));

vi.mock("@/components/admin/revision-history", () => ({
  RevisionHistory: () => null,
}));

import { PostEditorForm } from "@/components/admin/post-editor-form";

function renderForm() {
  return renderToStaticMarkup(
    <PostEditorForm
      action={() => undefined}
      allSeries={[]}
      allTags={[]}
      categories={[]}
      mode="create"
    />,
  );
}

describe("PostEditorForm", () => {
  it("collapses song, external links, series, and location under one Advanced details element", () => {
    const markup = renderForm();

    const detailsMatch = markup.match(
      /<details[^>]*data-testid="post-editor-advanced"[\s\S]*?<\/details>/,
    );
    expect(detailsMatch).not.toBeNull();

    const details = detailsMatch![0];
    expect(details).toContain("<summary");
    expect(details).toContain("Advanced");
    expect(details).toContain('name="songTitle"');
    expect(details).toContain('name="songUrl"');
    expect(details).toContain('name="seriesTitle"');
    expect(details).toContain('name="locationName"');
    expect(details).toContain('name="externalGalleryUrl"');
    expect(details).toContain('name="externalGalleryLabel"');
    expect(details).toContain("External Links");
    expect(details).toContain("+ Add link");
  });

  it("removes the static prose boxes", () => {
    const markup = renderForm();

    expect(markup).not.toContain("Publishing checklist");
    expect(markup).not.toContain("Story quality pass");
  });
});
