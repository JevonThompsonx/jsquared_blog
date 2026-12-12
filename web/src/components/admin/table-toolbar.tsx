"use client";

import type { Editor } from "@tiptap/react";

function TableButton({
  children,
  onClick,
  title,
}: {
  children: React.ReactNode;
  onClick: () => void;
  title: string;
}): React.JSX.Element {
  return (
    <button
      className="flex min-h-[2.5rem] min-w-[2.5rem] items-center justify-center rounded-md bg-[var(--card-bg)] px-2.5 py-1.5 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--accent-soft)]"
      onClick={onClick}
      title={title}
      type="button"
    >
      {children}
    </button>
  );
}

/**
 * Table controls for the rich-text editor. The insert button is always shown;
 * row/column controls appear only while the cursor is inside a table.
 */
export function TableToolbar({
  editor,
}: {
  editor: Editor;
}): React.JSX.Element {
  const run = (
    command: (
      chain: ReturnType<Editor["chain"]>,
    ) => ReturnType<Editor["chain"]>,
  ) =>
    command(editor.chain().focus(undefined, { scrollIntoView: false })).run();

  const inTable = editor.isActive("table");

  return (
    <>
      <TableButton
        onClick={() =>
          run((chain) =>
            chain.insertTable({ rows: 3, cols: 3, withHeaderRow: true }),
          )
        }
        title="Insert a 3x3 table"
      >
        Table
      </TableButton>
      {inTable ? (
        <>
          <TableButton
            onClick={() => run((chain) => chain.addRowAfter())}
            title="Add row below"
          >
            + Row
          </TableButton>
          <TableButton
            onClick={() => run((chain) => chain.addColumnAfter())}
            title="Add column right"
          >
            + Col
          </TableButton>
          <TableButton
            onClick={() => run((chain) => chain.deleteRow())}
            title="Delete row"
          >
            &minus; Row
          </TableButton>
          <TableButton
            onClick={() => run((chain) => chain.deleteColumn())}
            title="Delete column"
          >
            &minus; Col
          </TableButton>
          <TableButton
            onClick={() => run((chain) => chain.deleteTable())}
            title="Delete table"
          >
            Delete table
          </TableButton>
        </>
      ) : null}
    </>
  );
}
