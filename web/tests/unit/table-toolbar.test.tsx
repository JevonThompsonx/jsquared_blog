// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Editor } from "@tiptap/react";

import { TableToolbar } from "@/components/admin/table-toolbar";

function createChain() {
  const chain = {
    focus: vi.fn(() => chain),
    insertTable: vi.fn(() => chain),
    addRowAfter: vi.fn(() => chain),
    addColumnAfter: vi.fn(() => chain),
    deleteRow: vi.fn(() => chain),
    deleteColumn: vi.fn(() => chain),
    deleteTable: vi.fn(() => chain),
    run: vi.fn(() => true),
  };
  return chain;
}

describe("TableToolbar", () => {
  let container: HTMLDivElement;
  let root: Root;
  let chain: ReturnType<typeof createChain>;

  beforeEach(() => {
    chain = createChain();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  function fakeEditor(inTable: boolean): Editor {
    return {
      isActive: vi.fn((name: string) => inTable && name === "table"),
      chain: vi.fn(() => chain),
    } as unknown as Editor;
  }

  async function render(inTable: boolean) {
    await act(async () => {
      root.render(<TableToolbar editor={fakeEditor(inTable)} />);
    });
  }

  function clickButton(title: string) {
    const button = container.querySelector(`button[title="${title}"]`);
    expect(button).not.toBeNull();
    return act(async () => {
      button?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
  }

  it("always offers inserting a 3x3 table with a header row", async () => {
    await render(false);

    await clickButton("Insert a 3x3 table");

    expect(chain.insertTable).toHaveBeenCalledWith({
      rows: 3,
      cols: 3,
      withHeaderRow: true,
    });
    expect(chain.run).toHaveBeenCalled();
  });

  it("hides row and column controls outside a table", async () => {
    await render(false);

    expect(container.querySelector('button[title="Add row below"]')).toBeNull();
    expect(container.querySelector('button[title="Delete table"]')).toBeNull();
  });

  it("offers row, column and table controls inside a table", async () => {
    await render(true);

    await clickButton("Add row below");
    await clickButton("Add column right");
    await clickButton("Delete row");
    await clickButton("Delete column");
    await clickButton("Delete table");

    expect(chain.addRowAfter).toHaveBeenCalled();
    expect(chain.addColumnAfter).toHaveBeenCalled();
    expect(chain.deleteRow).toHaveBeenCalled();
    expect(chain.deleteColumn).toHaveBeenCalled();
    expect(chain.deleteTable).toHaveBeenCalled();
  });
});
