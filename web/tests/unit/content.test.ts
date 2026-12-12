import { describe, expect, it } from "vitest";

import {
  getContentConversionWarnings,
  getReadingTimeMinutes,
  getWordCount,
  htmlToPlainText,
  processHeadings,
  renderTiptapJson,
  sanitizeRichTextHtml,
} from "@/lib/content";

describe("getContentConversionWarnings", () => {
  it("returns nothing for a canonical, fully supported document", () => {
    const json = JSON.stringify({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Hello",
              marks: [
                { type: "bold" },
                { type: "link", attrs: { href: "/posts/x" } },
              ],
            },
          ],
        },
        {
          type: "image",
          attrs: { src: "https://res.cloudinary.com/x.jpg", alt: "A view" },
        },
      ],
    });

    expect(getContentConversionWarnings(json, "tiptap-json")).toEqual([]);
  });

  it("warns when the stored body is legacy HTML", () => {
    const legacy = JSON.stringify({
      type: "legacy-html",
      html: "<p>Old story</p>",
    });

    const warnings = getContentConversionWarnings(legacy, "legacy-html");

    expect(warnings.map((warning) => warning.id)).toContain("legacy-html");
  });

  it("names unsupported nodes and marks", () => {
    const json = JSON.stringify({
      type: "doc",
      content: [
        { type: "mention", attrs: { id: "1" } },
        {
          type: "paragraph",
          content: [
            { type: "text", text: "Hi", marks: [{ type: "highlight" }] },
          ],
        },
      ],
    });

    const warnings = getContentConversionWarnings(json, "tiptap-json");

    expect(warnings).toHaveLength(1);
    expect(warnings[0].id).toBe("unsupported-content");
    expect(warnings[0].message).toContain('node "mention"');
    expect(warnings[0].message).toContain('mark "highlight"');
  });

  it("warns when the stored body is not valid Tiptap JSON", () => {
    const warnings = getContentConversionWarnings("not-json", "tiptap-json");

    expect(warnings.map((warning) => warning.id)).toContain("invalid-json");
  });
});

describe("thoughts block summary round-trip", () => {
  it("keeps the summary through render and sanitize", () => {
    const json = JSON.stringify({
      type: "doc",
      content: [
        {
          type: "thoughtsBlock",
          attrs: { summary: "Camp notes" },
          content: [
            { type: "paragraph", content: [{ type: "text", text: "Body" }] },
          ],
        },
      ],
    });

    const html = renderTiptapJson(json);

    expect(html).toContain("<summary>Camp notes</summary>");
    expect(sanitizeRichTextHtml(html)).toContain(
      "<summary>Camp notes</summary>",
    );
  });
});

describe("htmlToPlainText", () => {
  it("strips HTML tags", () => {
    expect(htmlToPlainText("<p>Hello world</p>")).toBe("Hello world");
  });

  it("collapses whitespace", () => {
    expect(htmlToPlainText("<p>Hello</p><p>World</p>")).toBe("Hello World");
  });

  it("handles null input gracefully", () => {
    expect(htmlToPlainText(null)).toBe("");
  });

  it("handles empty string", () => {
    expect(htmlToPlainText("")).toBe("");
  });

  it("strips nested tags", () => {
    expect(
      htmlToPlainText("<p><strong>Bold</strong> and <em>italic</em></p>"),
    ).toBe("Bold and italic");
  });
});

describe("reading helpers", () => {
  it("counts words from sanitized html", () => {
    expect(getWordCount("<p>Hello <strong>road trip</strong> crew</p>")).toBe(
      4,
    );
  });

  it("returns zero minutes for empty content", () => {
    expect(getReadingTimeMinutes("")).toBe(0);
  });

  it("rounds reading time up", () => {
    const content = `<p>${Array.from({ length: 221 }, () => "trail").join(" ")}</p>`;
    expect(getReadingTimeMinutes(content)).toBe(2);
  });
});

describe("renderTiptapJson", () => {
  it("returns null for null input", () => {
    expect(renderTiptapJson(null)).toBeNull();
  });

  it("returns null for empty string", () => {
    expect(renderTiptapJson("")).toBeNull();
  });

  it("renders a simple paragraph node", () => {
    const json = JSON.stringify({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "Hello world" }],
        },
      ],
    });
    const result = renderTiptapJson(json);
    expect(result).toContain("Hello world");
    expect(result).toContain("<p>");
  });

  it("renders bold text", () => {
    const json = JSON.stringify({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Bold text",
              marks: [{ type: "bold" }],
            },
          ],
        },
      ],
    });
    const result = renderTiptapJson(json);
    expect(result).toContain("<strong>Bold text</strong>");
  });

  it("renders underline marks instead of dropping them", () => {
    const json = JSON.stringify({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Underlined",
              marks: [{ type: "underline" }],
            },
          ],
        },
      ],
    });

    expect(renderTiptapJson(json)).toContain("<u>Underlined</u>");
  });

  it("preserves in-site links without forcing a new tab", () => {
    const json = JSON.stringify({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Read more",
              marks: [{ type: "link", attrs: { href: "/posts/road-trip" } }],
            },
          ],
        },
      ],
    });

    const result = renderTiptapJson(json);

    expect(result).toContain('<a href="/posts/road-trip">Read more</a>');
    expect(result).not.toContain('target="_blank"');
  });

  it("preserves in-page anchor links", () => {
    const json = JSON.stringify({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Jump",
              marks: [{ type: "link", attrs: { href: "#day-one" } }],
            },
          ],
        },
      ],
    });

    expect(renderTiptapJson(json)).toContain('<a href="#day-one">Jump</a>');
  });

  it("drops unsafe or ambiguous link targets", () => {
    const unsafeHrefs = [
      "javascript:alert(1)",
      "//evil.example",
      "/\\evil.example",
      "java\tscript:alert(1)",
    ];

    for (const href of unsafeHrefs) {
      const json = JSON.stringify({
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "Click",
                marks: [{ type: "link", attrs: { href } }],
              },
            ],
          },
        ],
      });

      const result = renderTiptapJson(json);

      expect(result).toContain("Click");
      expect(result).not.toContain("href=");
    }
  });

  it("renders headings at the correct level", () => {
    const json = JSON.stringify({
      type: "doc",
      content: [
        {
          type: "heading",
          attrs: { level: 2 },
          content: [{ type: "text", text: "Section title" }],
        },
      ],
    });
    const result = renderTiptapJson(json);
    expect(result).toContain("<h2>");
    expect(result).toContain("Section title");
  });

  it("clamps a level-1 heading to h2 so the post title stays the only h1", () => {
    const json = JSON.stringify({
      type: "doc",
      content: [
        {
          type: "heading",
          attrs: { level: 1 },
          content: [{ type: "text", text: "Body title" }],
        },
      ],
    });

    const result = renderTiptapJson(json);

    expect(result).toContain("<h2>Body title</h2>");
    expect(result).not.toContain("<h1>");
  });

  it("demotes a legacy h1 in sanitized rich text", () => {
    expect(sanitizeRichTextHtml("<h1>Legacy title</h1>")).toBe(
      "<h2>Legacy title</h2>",
    );
  });

  it("renders a legacy-html payload via sanitization", () => {
    const json = JSON.stringify({
      type: "legacy-html",
      html: "<p>Old content</p>",
    });
    const result = renderTiptapJson(json);
    expect(result).toContain("Old content");
  });

  it("returns null for malformed JSON", () => {
    expect(renderTiptapJson("{not valid json")).toBeNull();
  });

  it("returns null when the root type is not doc", () => {
    expect(renderTiptapJson(JSON.stringify({ type: "paragraph" }))).toBeNull();
  });

  it("escapes HTML entities in text content", () => {
    const json = JSON.stringify({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "<script>alert(1)</script>" }],
        },
      ],
    });
    const result = renderTiptapJson(json);
    expect(result).not.toContain("<script>");
  });

  it("renders a collapsible thoughts block from canonical tiptap json", () => {
    const json = JSON.stringify({
      type: "doc",
      content: [
        {
          type: "thoughtsBlock",
          attrs: { summary: "Post-trip thoughts" },
          content: [
            {
              type: "paragraph",
              content: [{ type: "text", text: "Pack lighter next time." }],
            },
          ],
        },
      ],
    });

    const result = renderTiptapJson(json);

    expect(result).toContain("<details>");
    expect(result).toContain("<summary>Post-trip thoughts</summary>");
    expect(result).toContain("<p>Pack lighter next time.</p>");
    expect(result).toContain("</details>");
  });

  it("escapes html inside thoughts block summary text", () => {
    const json = JSON.stringify({
      type: "doc",
      content: [
        {
          type: "thoughtsBlock",
          attrs: { summary: "<img src=x onerror=alert(1)>" },
          content: [
            {
              type: "paragraph",
              content: [{ type: "text", text: "Body" }],
            },
          ],
        },
      ],
    });

    const result = renderTiptapJson(json);

    expect(result).toContain(
      "<summary>&lt;img src=x onerror=alert(1)&gt;</summary>",
    );
    expect(result).not.toContain("<img src=x onerror=alert(1)>");
  });
});

describe("sanitizeRichTextHtml", () => {
  it("removes dangerous attributes that regex stripping misses", () => {
    const sanitized = sanitizeRichTextHtml(
      '<img src="https://example.com/road.jpg" alt="Road" srcset="https://example.com/road.jpg 1x, https://example.com/road-2x.jpg 2x" style="position:fixed" data-evil="1" />',
    );

    expect(sanitized).toContain('src="https://example.com/road.jpg"');
    expect(sanitized).toContain('alt="Road"');
    expect(sanitized).toContain('loading="lazy"');
    expect(sanitized).not.toContain("srcset=");
    expect(sanitized).not.toContain("style=");
    expect(sanitized).not.toContain("data-evil=");
  });

  it("drops unsafe nested content while preserving allowed markup", () => {
    const sanitized = sanitizeRichTextHtml(
      '<p>Trail <span style="color:red"><a href="https://example.com" onclick="alert(1)">guide</a></span><svg><script>alert(1)</script></svg></p>',
    );

    expect(sanitized).toBe(
      '<p>Trail <a href="https://example.com" target="_blank" rel="noreferrer">guide</a></p>',
    );
  });

  it("keeps underline and in-site links through the sanitizer", () => {
    const sanitized = sanitizeRichTextHtml(
      '<p><u>Note</u> <a href="/tags/hikes">Hikes</a></p>',
    );

    expect(sanitized).toBe(
      '<p><u>Note</u> <a href="/tags/hikes">Hikes</a></p>',
    );
  });

  it("normalizes legacy html links to the safe allowlist", () => {
    const result = renderTiptapJson(
      JSON.stringify({
        type: "legacy-html",
        html: '<p><a href="mailto:hello@example.com" class="cta" target="_self">Email me</a></p>',
      }),
    );

    expect(result).toBe(
      '<p><a href="mailto:hello@example.com" target="_blank" rel="noreferrer">Email me</a></p>',
    );
  });

  it("sanitizes collapsible thoughts block markup while preserving safe details and summary tags", () => {
    const sanitized = sanitizeRichTextHtml(
      '<details open onclick="alert(1)" class="x"><summary data-evil="1">Thoughts</summary><p>Safe copy</p><script>alert(1)</script></details>',
    );

    expect(sanitized).toBe(
      "<details><summary>Thoughts</summary><p>Safe copy</p></details>",
    );
  });

  it("preserves valid width/height and emits decoding=async for CLS", () => {
    const sanitized = sanitizeRichTextHtml(
      '<img src="https://example.com/road.jpg" alt="Road" width="800" height="600" />',
    );

    expect(sanitized).toContain('width="800"');
    expect(sanitized).toContain('height="600"');
    expect(sanitized).toContain('loading="lazy"');
    expect(sanitized).toContain('decoding="async"');
  });

  it("drops invalid width/height but still emits decoding=async", () => {
    const sanitized = sanitizeRichTextHtml(
      '<img src="https://example.com/road.jpg" alt="Road" width="evil" height="-5" />',
    );

    expect(sanitized).toContain('loading="lazy"');
    expect(sanitized).toContain('decoding="async"');
    expect(sanitized).not.toContain("width=");
    expect(sanitized).not.toContain("height=");
  });
});

describe("image CLS attributes (tiptap)", () => {
  it("emits width/height/decoding on tiptap image nodes when dimensions exist", () => {
    const json = JSON.stringify({
      type: "doc",
      content: [
        {
          type: "image",
          attrs: {
            src: "https://example.com/trail.jpg",
            alt: "Trail",
            width: 800,
            height: 600,
          },
        },
      ],
    });
    const result = renderTiptapJson(json);

    expect(result).toContain('width="800"');
    expect(result).toContain('height="600"');
    expect(result).toContain('loading="lazy"');
    expect(result).toContain('decoding="async"');
  });

  it("emits decoding=async even without dimensions", () => {
    const json = JSON.stringify({
      type: "doc",
      content: [
        {
          type: "image",
          attrs: { src: "https://example.com/trail.jpg", alt: "Trail" },
        },
      ],
    });
    const result = renderTiptapJson(json);

    expect(result).toContain('loading="lazy"');
    expect(result).toContain('decoding="async"');
  });

  it("strips huge numeric dimensions above the 10000 cap", () => {
    const json = JSON.stringify({
      type: "doc",
      content: [
        {
          type: "image",
          attrs: {
            src: "https://example.com/trail.jpg",
            alt: "Trail",
            width: 99999999,
            height: 500,
          },
        },
      ],
    });
    const result = renderTiptapJson(json);

    expect(result).not.toContain('width="99999999"');
    expect(result).toContain('height="500"');
  });

  it("strips huge string dimensions above the 10000 cap", () => {
    const sanitized = sanitizeRichTextHtml(
      '<img src="https://example.com/road.jpg" alt="Road" width="99999999" height="600" />',
    );

    expect(sanitized).not.toContain('width="99999999"');
    expect(sanitized).toContain('height="600"');
  });
});

describe("image captions (tiptap)", () => {
  it("renders a captioned image as figure + figcaption", () => {
    const json = JSON.stringify({
      type: "doc",
      content: [
        {
          type: "image",
          attrs: {
            src: "https://res.cloudinary.com/demo/trail.jpg",
            alt: "Trail",
            caption: "Looking back down the ridge",
          },
        },
      ],
    });

    const result = renderTiptapJson(json);

    expect(result).toMatch(
      /<figure><img[^>]+><figcaption>Looking back down the ridge<\/figcaption><\/figure>/,
    );
  });

  it("keeps an uncaptioned image as a bare img", () => {
    const json = JSON.stringify({
      type: "doc",
      content: [
        {
          type: "image",
          attrs: {
            src: "https://res.cloudinary.com/demo/trail.jpg",
            alt: "Trail",
          },
        },
      ],
    });

    const result = renderTiptapJson(json);

    expect(result).not.toContain("<figure>");
    expect(result).toContain("<img");
  });

  it("escapes caption markup instead of rendering it", () => {
    const json = JSON.stringify({
      type: "doc",
      content: [
        {
          type: "image",
          attrs: {
            src: "https://res.cloudinary.com/demo/trail.jpg",
            alt: "Trail",
            caption: "<b>bold</b><script>alert(1)</script>",
          },
        },
      ],
    });

    const result = renderTiptapJson(json);

    expect(result).toContain("&lt;b&gt;bold&lt;/b&gt;");
    expect(result).not.toContain("<script");
    expect(result).not.toContain("<b>bold</b>");
  });

  it("keeps figure and figcaption through the sanitizer", () => {
    const sanitized = sanitizeRichTextHtml(
      '<figure><img src="https://example.com/a.jpg" alt="A"><figcaption>Caption</figcaption></figure>',
    );

    expect(sanitized).toContain("<figure>");
    expect(sanitized).toContain("<figcaption>Caption</figcaption>");
    expect(sanitized).toContain("</figure>");
  });
});

describe("tables (tiptap)", () => {
  function cell(
    type: "tableHeader" | "tableCell",
    text: string,
    attrs: Record<string, unknown> = {},
  ) {
    return {
      type,
      attrs,
      content: [{ type: "paragraph", content: [{ type: "text", text }] }],
    };
  }

  function tableJson(rows: ReturnType<typeof cell>[][]) {
    return JSON.stringify({
      type: "doc",
      content: [
        {
          type: "table",
          content: rows.map((row) => ({ type: "tableRow", content: row })),
        },
      ],
    });
  }

  it("renders a 3x3 table with a header row and keeps it through the sanitizer", () => {
    const rows = Array.from({ length: 3 }, (_, rowIndex) =>
      Array.from({ length: 3 }, (_, columnIndex) =>
        cell(
          rowIndex === 0 ? "tableHeader" : "tableCell",
          `r${rowIndex}c${columnIndex}`,
        ),
      ),
    );

    const result = renderTiptapJson(tableJson(rows)) ?? "";

    expect(result).toContain("<table>");
    expect(result).toContain("</table>");
    expect(result.match(/<tr>/g)).toHaveLength(3);
    expect(result.match(/<th>/g)).toHaveLength(3);
    expect(result.match(/<td>/g)).toHaveLength(6);
    expect(result).toContain("<p>r1c1</p>");
  });

  it("keeps colspan and rowspan but drops undocumented cell attributes", () => {
    const result =
      renderTiptapJson(
        tableJson([
          [
            cell("tableHeader", "Merged", {
              colspan: 2,
              rowspan: 2,
              style: "color:red",
            }),
          ],
        ]),
      ) ?? "";

    expect(result).toContain('colspan="2"');
    expect(result).toContain('rowspan="2"');
    expect(result).not.toContain("style=");
  });

  it("escapes cell text instead of rendering markup", () => {
    const result =
      renderTiptapJson(
        tableJson([[cell("tableCell", "<script>alert(1)</script>")]]),
      ) ?? "";

    expect(result).not.toContain("<script");
    expect(result).toContain("&lt;script&gt;");
  });
});

describe("task lists (tiptap)", () => {
  function taskListJson(items: { checked: boolean; text: string }[]) {
    return JSON.stringify({
      type: "doc",
      content: [
        {
          type: "taskList",
          content: items.map((item) => ({
            type: "taskItem",
            attrs: { checked: item.checked },
            content: [
              {
                type: "paragraph",
                content: [{ type: "text", text: item.text }],
              },
            ],
          })),
        },
      ],
    });
  }

  it("renders checked and unchecked items as disabled checkboxes", () => {
    const result =
      renderTiptapJson(
        taskListJson([
          { checked: true, text: "Pack tent" },
          { checked: false, text: "Buy food" },
        ]),
      ) ?? "";

    expect(result).toContain('<ul class="task-list">');
    expect(result.match(/<li>/g)).toHaveLength(2);
    expect(result.match(/type="checkbox"/g)).toHaveLength(2);
    expect(result.match(/<input[^>]*checked/g)).toHaveLength(1);
    expect(result.match(/<input[^>]*disabled/g)).toHaveLength(2);
    expect(result).toContain("Pack tent");
    expect(result).toContain("Buy food");
  });

  it("forces stored inputs to disabled checkboxes", () => {
    const sanitized = sanitizeRichTextHtml(
      '<input type="image" src="https://example.com/x" checked>',
    );

    expect(sanitized).toContain('type="checkbox"');
    expect(sanitized).not.toContain('type="image"');
    expect(sanitized).toContain("disabled");
  });

  it("drops arbitrary classes from lists", () => {
    const sanitized = sanitizeRichTextHtml(
      '<ul class="editor-image-controls"><li>x</li></ul>',
    );

    expect(sanitized).not.toContain("editor-image-controls");
  });
});

describe("video embeds (tiptap)", () => {
  function videoJson(provider: string, videoId: string) {
    return JSON.stringify({
      type: "doc",
      content: [{ type: "videoEmbed", attrs: { provider, videoId } }],
    });
  }

  it("renders a validated YouTube embed on the privacy-enhanced host", () => {
    const result = renderTiptapJson(videoJson("youtube", "dQw4w9WgXcQ")) ?? "";

    expect(result).toContain(
      '<iframe src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"',
    );
    expect(result).toContain('loading="lazy"');
    expect(result).toContain("allowfullscreen");
  });

  it("renders a validated Vimeo embed", () => {
    const result = renderTiptapJson(videoJson("vimeo", "123456789")) ?? "";

    expect(result).toContain(
      '<iframe src="https://player.vimeo.com/video/123456789"',
    );
  });

  it("drops an invalid provider or id", () => {
    for (const json of [
      videoJson("youtube", "<script>alert(1)</script>"),
      videoJson("evil", "dQw4w9WgXcQ"),
      videoJson("vimeo", "12"),
    ]) {
      expect(renderTiptapJson(json) ?? "").not.toContain("<iframe");
    }
  });

  it("removes stored iframes that point anywhere else", () => {
    const sanitized = sanitizeRichTextHtml(
      '<iframe src="https://evil.example/embed/x"></iframe><iframe src="javascript:alert(1)"></iframe>',
    );

    expect(sanitized).not.toContain("<iframe");
  });

  it("keeps only the allowlisted embed host and attributes", () => {
    const sanitized = sanitizeRichTextHtml(
      '<iframe src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ" onload="alert(1)" allow="camera"></iframe>',
    );

    expect(sanitized).toContain("youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(sanitized).not.toContain("onload");
    expect(sanitized).not.toContain("camera");
  });
});

describe("processHeadings", () => {
  it("adds id attributes to h2 headings", () => {
    const { html, headings } = processHeadings("<h2>My Section</h2>");
    expect(html).toContain('id="my-section"');
    expect(headings).toHaveLength(1);
    expect(headings[0]).toMatchObject({
      id: "my-section",
      text: "My Section",
      level: 2,
    });
  });

  it("adds id attributes to h3 and h4 headings", () => {
    const { html, headings } = processHeadings("<h3>Sub</h3><h4>Deep</h4>");
    expect(headings).toHaveLength(2);
    expect(headings[0]?.level).toBe(3);
    expect(headings[1]?.level).toBe(4);
    expect(html).toContain('id="sub"');
    expect(html).toContain('id="deep"');
  });

  it("does not process h1 or h5 headings", () => {
    const { headings } = processHeadings("<h1>Title</h1><h5>Fine</h5>");
    expect(headings).toHaveLength(0);
  });

  it("deduplicates heading ids with a counter suffix", () => {
    const { headings } = processHeadings("<h2>Tips</h2><h2>Tips</h2>");
    expect(headings[0]?.id).toBe("tips");
    expect(headings[1]?.id).toBe("tips-1");
  });

  it("returns unchanged html and empty headings for plain text", () => {
    const input = "<p>Just a paragraph</p>";
    const { html, headings } = processHeadings(input);
    expect(html).toBe(input);
    expect(headings).toHaveLength(0);
  });
});

describe("sanitizeRichTextHtml — self-hosted images", () => {
  it("keeps root-relative /media images and their alt text", () => {
    const sanitized = sanitizeRichTextHtml(
      '<img src="/media/2026/11/a79493f1c6fad250-first-adventure.webp" alt="Lake">',
    );

    expect(sanitized).toContain(
      'src="/media/2026/11/a79493f1c6fad250-first-adventure.webp"',
    );
    expect(sanitized).toContain('alt="Lake"');
  });

  it("keeps bundled /images assets", () => {
    const sanitized = sanitizeRichTextHtml(
      '<img src="/images/us.webp" alt="Author">',
    );

    expect(sanitized).toContain('src="/images/us.webp"');
  });

  it("drops traversal paths that escape the media root", () => {
    const sanitized = sanitizeRichTextHtml(
      '<img src="/media/../../etc/passwd.webp" alt="bad">',
    );

    expect(sanitized).not.toContain("passwd");
    expect(sanitized).not.toContain("src=");
  });

  it("drops protocol-relative and non-media relative paths", () => {
    expect(
      sanitizeRichTextHtml('<img src="//evil.example/x.jpg" alt="bad">'),
    ).not.toContain("evil.example");
    expect(
      sanitizeRichTextHtml('<img src="relative/photo.jpg" alt="bad">'),
    ).not.toContain("relative/photo.jpg");
  });
});
