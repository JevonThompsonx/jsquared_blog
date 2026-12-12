// @vitest-environment jsdom

import { describe, expect, it } from "vitest";

import { cleanPastedHtml } from "@/lib/paste-cleanup";

// Representative Microsoft Word clipboard HTML (namespace elements, mso-*
// styles, conditional list markers).
const WORD_HTML = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head><meta http-equiv="Content-Type" content="text/html; charset=utf-8"><style><!-- p.MsoNormal {mso-style-unhide:no; font-family:Calibri;} --></style></head>
<body lang="EN-US" style="word-wrap:break-word">
<p class="MsoNormal" style="margin:0in;font-family:Calibri;mso-pagination:widow-orphan"><b>Heading</b><o:p></o:p></p>
<p class="MsoListParagraphCxSpFirst" style="text-indent:-.25in;mso-list:l0 level1 lfo1"><![if !supportLists]><span style="mso-list:Ignore">1.<span style="font:7.0pt 'Times New Roman'">&nbsp;&nbsp;</span></span><![endif]>First item</p>
<p class="MsoNormal" style="margin:0in"><span style="mso-bidi-font-family:Calibri">Word text</span><o:p>&nbsp;</o:p></p>
</body></html>`;

// Representative Google Docs clipboard HTML (wrapper <b>, docs-internal id,
// span-heavy styling, real lists).
const GDOCS_HTML = `<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-123"><p dir="ltr" style="line-height:1.38;margin-top:0pt;"><span style="font-size:11pt;font-family:Arial;color:#000000;">Intro</span></p><ul><li dir="ltr" style="list-style-type:disc;"><p dir="ltr" role="presentation"><span>First</span></p></li><li dir="ltr" style="list-style-type:disc;"><p dir="ltr" role="presentation"><span>Second</span></p></li></ul></b>`;

describe("cleanPastedHtml", () => {
  it("strips Word namespace elements, mso styles and span bloat", () => {
    const cleaned = cleanPastedHtml(WORD_HTML);

    expect(cleaned).not.toContain("mso-");
    expect(cleaned).not.toContain("<style");
    expect(cleaned).not.toContain("<o:p");
    expect(cleaned).not.toContain("<span");
    expect(cleaned).not.toContain("MsoNormal");

    expect(cleaned).toContain("Heading");
    expect(cleaned).toContain("First item");
    expect(cleaned).toContain("Word text");
  });

  it("cleans Google Docs wrappers while keeping lists", () => {
    const cleaned = cleanPastedHtml(GDOCS_HTML);

    expect(cleaned).not.toContain("docs-internal-guid");
    expect(cleaned).not.toContain("<span");
    expect(cleaned).not.toContain("<b");

    expect(cleaned).toContain("<ul>");
    expect(cleaned.match(/<li[\s>]/g)).toHaveLength(2);
    expect(cleaned).toContain("First");
    expect(cleaned).toContain("Second");
    expect(cleaned).toContain("Intro");
  });

  it("keeps links, tables and images intact", () => {
    const cleaned = cleanPastedHtml(
      '<p>See <a href="https://example.com">link</a></p><table><tbody><tr><td>cell</td></tr></tbody></table><img src="https://example.com/a.jpg" alt="A">',
    );

    expect(cleaned).toContain('<a href="https://example.com">link</a>');
    expect(cleaned).toContain("<table>");
    expect(cleaned).toContain("<td>cell</td>");
    expect(cleaned).toContain('<img src="https://example.com/a.jpg" alt="A">');
  });
});
