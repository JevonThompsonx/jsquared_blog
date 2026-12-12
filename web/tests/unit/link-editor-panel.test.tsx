// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LinkEditorPanel } from "@/components/admin/link-editor-panel";

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function buttonByText(container: HTMLElement, text: string): HTMLButtonElement {
  const button = Array.from(container.querySelectorAll("button")).find(
    (candidate) => candidate.textContent?.trim() === text,
  );
  expect(button).toBeDefined();
  return button as HTMLButtonElement;
}

describe("LinkEditorPanel", () => {
  let container: HTMLDivElement;
  let root: Root;
  const onApply = vi.fn();
  const onCancel = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers();
    onApply.mockReset();
    onCancel.mockReset();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  async function render(initialHref = "") {
    await act(async () => {
      root.render(
        <LinkEditorPanel
          initialHref={initialHref}
          onApply={onApply}
          onCancel={onCancel}
        />,
      );
    });
  }

  it("shows an inline error and does not apply an invalid link", async () => {
    await render();

    const input = container.querySelector(
      'input[aria-label="Link URL"]',
    ) as HTMLInputElement;
    await act(async () => {
      setInputValue(input, "javascript:alert(1)");
    });
    await act(async () => {
      buttonByText(container, "Apply link").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      );
    });

    expect(onApply).not.toHaveBeenCalled();
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      "Use https://",
    );
  });

  it("applies a valid internal or external link", async () => {
    await render();

    const input = container.querySelector(
      'input[aria-label="Link URL"]',
    ) as HTMLInputElement;
    await act(async () => {
      setInputValue(input, "/posts/van-life");
    });
    await act(async () => {
      buttonByText(container, "Apply link").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      );
    });

    expect(onApply).toHaveBeenCalledWith("/posts/van-life");
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });

  it("fills the link from a picked post and applies /posts/<slug>", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              posts: [
                {
                  id: "p1",
                  slug: "van-life",
                  title: "Van Life",
                  status: "published",
                },
              ],
            }),
            { status: 200 },
          ),
      ),
    );

    await render();

    const search = container.querySelector(
      'input[aria-label="Search posts"]',
    ) as HTMLInputElement;
    await act(async () => {
      setInputValue(search, "van");
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    const result = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent?.includes("Van Life"),
    );
    expect(result).toBeDefined();

    await act(async () => {
      result?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    const linkInput = container.querySelector(
      'input[aria-label="Link URL"]',
    ) as HTMLInputElement;
    expect(linkInput.value).toBe("/posts/van-life");

    await act(async () => {
      buttonByText(container, "Apply link").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      );
    });

    expect(onApply).toHaveBeenCalledWith("/posts/van-life");
  });

  it("removes the link through the explicit action", async () => {
    await render("https://example.com");

    await act(async () => {
      buttonByText(container, "Remove link").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      );
    });

    expect(onApply).toHaveBeenCalledWith("");
  });
});
