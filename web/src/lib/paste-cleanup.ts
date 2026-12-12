const DROPPED_TAGS = [
  "style",
  "meta",
  "link",
  "title",
  "script",
  "noscript",
  "xml",
];

function unwrap(element: Element): void {
  const parent = element.parentNode;
  if (!parent) {
    return;
  }

  while (element.firstChild) {
    parent.insertBefore(element.firstChild, element);
  }
  parent.removeChild(element);
}

function cleanStyleAttribute(element: Element): void {
  const style = element.getAttribute("style");
  if (!style) {
    return;
  }

  const kept = style
    .split(";")
    .map((declaration) => declaration.trim())
    .filter(Boolean)
    .filter((declaration) => {
      const property = declaration.split(":")[0]?.trim().toLowerCase() ?? "";
      return property !== "" && !property.startsWith("mso-");
    });

  if (kept.length > 0) {
    element.setAttribute("style", kept.join("; "));
  } else {
    element.removeAttribute("style");
  }
}

function stripEditorAttributes(element: Element): void {
  for (const attribute of Array.from(element.attributes)) {
    const name = attribute.name.toLowerCase();

    if (
      name.startsWith("mso") ||
      name.startsWith("o:") ||
      name.startsWith("v:") ||
      name === "lang" ||
      name === "xmlns" ||
      name === "xmlns:o" ||
      name === "xmlns:w"
    ) {
      element.removeAttribute(attribute.name);
      continue;
    }

    // Word paragraph classes (MsoNormal, MsoListParagraph, …) and Google Docs
    // internal ids carry no meaning in our editor.
    if (name === "class" && /^Mso/i.test(attribute.value)) {
      element.removeAttribute("class");
    } else if (
      name === "id" &&
      attribute.value.startsWith("docs-internal-guid")
    ) {
      element.removeAttribute("id");
    }
  }
}

/**
 * Normalizes HTML pasted from Word or Google Docs: drops their style/namespace
 * cruft, keeps the visible text, and never touches list, table or link
 * structure.
 */
export function cleanPastedHtml(html: string): string {
  if (typeof DOMParser === "undefined") {
    return html;
  }

  const document = new DOMParser().parseFromString(html, "text/html");
  const body = document.body;

  for (const tag of DROPPED_TAGS) {
    body.querySelectorAll(tag).forEach((element) => element.remove());
  }

  // Word wraps list markers and runs in <o:p>/<v:…> namespace elements.
  body.querySelectorAll("*").forEach((element) => {
    const tag = element.tagName.toLowerCase();
    if (tag.startsWith("o:") || tag.startsWith("v:")) {
      element.remove();
    }
  });

  const walker = document.createTreeWalker(body, NodeFilter.SHOW_COMMENT);
  const comments: Comment[] = [];
  while (walker.nextNode()) {
    comments.push(walker.currentNode as Comment);
  }
  comments.forEach((comment) => comment.remove());

  body.querySelectorAll("*").forEach((element) => {
    stripEditorAttributes(element);
    cleanStyleAttribute(element);
  });

  // Google Docs wraps the whole clipboard in <b style="font-weight:normal">.
  body.querySelectorAll('b[style*="font-weight"]').forEach((bold) => {
    if (/font-weight\s*:\s*normal/i.test(bold.getAttribute("style") ?? "")) {
      unwrap(bold);
    }
  });

  // Spans only carry Word/GDocs styling; the text inside is what matters.
  body.querySelectorAll("span").forEach((span) => unwrap(span));

  // Empty paragraphs left behind by Word's <o:p></o:p> runs.
  body.querySelectorAll("p").forEach((paragraph) => {
    if (
      (paragraph.textContent ?? "").replace(/\u00a0/g, " ").trim() === "" &&
      !paragraph.querySelector("img")
    ) {
      paragraph.remove();
    }
  });

  return body.innerHTML;
}
