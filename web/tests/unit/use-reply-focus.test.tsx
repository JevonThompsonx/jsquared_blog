// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useReplyFocus } from "@/lib/use-reply-focus";

function Harness({ isOpen }: { isOpen: boolean }) {
  const { triggerRef, fieldRef } = useReplyFocus(isOpen);

  return (
    <div>
      <button ref={triggerRef} type="button">
        Reply
      </button>
      {isOpen ? <textarea ref={fieldRef} aria-label="Reply body" /> : null}
    </div>
  );
}

describe("useReplyFocus", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.unstubAllGlobals();
  });

  function render(isOpen: boolean) {
    act(() => {
      root.render(<Harness isOpen={isOpen} />);
    });
  }

  function trigger(): HTMLButtonElement {
    return container.querySelector("button")!;
  }

  function field(): HTMLTextAreaElement | null {
    return container.querySelector("textarea");
  }

  it("focuses the reply field when the reply box opens", () => {
    render(false);
    render(true);

    expect(document.activeElement).toBe(field());
  });

  it("returns focus to the reply button when the reply box closes", () => {
    render(false);
    render(true);
    render(false);

    expect(document.activeElement).toBe(trigger());
  });

  it("does not steal focus on first render while closed", () => {
    const outside = document.createElement("button");
    document.body.appendChild(outside);
    act(() => outside.focus());

    render(false);

    expect(document.activeElement).toBe(outside);
    outside.remove();
  });
});
