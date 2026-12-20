import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseMarkdown, renderMarkdown, safeHref } from "./markdown";

const html = (source: string) => renderToStaticMarkup(<>{renderMarkdown(source)}</>);

describe("renderMarkdown", () => {
  it("renders headings, paragraphs and inline emphasis", () => {
    const out = html("# Title\n\nHello **bold**, *italic*, ~~old~~ and `code`.");
    expect(out).toContain("<h1>Title</h1>");
    expect(out).toContain("<strong>bold</strong>");
    expect(out).toContain("<em>italic</em>");
    expect(out).toContain("<del>old</del>");
    expect(out).toContain("<code>code</code>");
  });

  it("keeps single newlines inside a paragraph as line breaks", () => {
    expect(html("first line\nsecond line")).toBe("<p>first line<br/>second line</p>");
  });

  it("renders unordered and ordered lists, blockquotes and rules", () => {
    expect(html("- one\n- two")).toBe("<ul><li>one</li><li>two</li></ul>");
    expect(html("1. one\n2. two")).toBe("<ol><li>one</li><li>two</li></ol>");
    expect(html("> quoted")).toBe("<blockquote>quoted</blockquote>");
    expect(html("---")).toBe("<hr/>");
  });

  it("renders fenced code blocks literally, without parsing markdown inside", () => {
    const out = html("```ts\nconst x = **1** < 2;\n```");
    expect(out).toBe("<pre><code>const x = **1** &lt; 2;</code></pre>");
  });

  it("turns http(s) and mailto links into safe external anchors", () => {
    expect(html("[Lime](https://example.com)")).toBe(
      '<p><a href="https://example.com" target="_blank" rel="noopener noreferrer">Lime</a></p>',
    );
    expect(html("[mail](mailto:hi@example.com)")).toContain('href="mailto:hi@example.com"');
  });

  it("never turns unsafe URLs into anchors", () => {
    for (const source of ["[x](javascript:alert(1))", "[x](data:text/html,hi)", "[x](//evil.example)", "[x](vbscript:1)"]) {
      const out = html(source);
      expect(out).not.toContain("<a ");
      expect(out).not.toContain("href");
    }
    expect(html("[x](javascript:alert(1))")).toContain("javascript:alert(1)");
  });

  it("shows raw HTML as literal text instead of rendering it", () => {
    const out = html('<script>alert("x")</script>\n\n<img src=x onerror=alert(1)>');
    expect(out).not.toContain("<script");
    expect(out).not.toContain("<img");
    expect(out).toContain("&lt;script&gt;");
    expect(out).toContain("&lt;img src=x onerror=alert(1)&gt;");
  });

  it("leaves underscores inside words alone but still parses _emphasis_", () => {
    expect(html("snake_case_name")).toBe("<p>snake_case_name</p>");
    expect(html("an _important_ note")).toBe("<p>an <em>important</em> note</p>");
  });

  it("supports escaped punctuation", () => {
    expect(html("\\*not italic\\*")).toBe("<p>*not italic*</p>");
  });
});

describe("parseMarkdown", () => {
  it("normalizes Windows line endings", () => {
    const blocks = parseMarkdown("# A\r\n\r\nB");
    expect(blocks).toEqual([
      { type: "heading", level: 1, text: "A" },
      { type: "paragraph", text: "B" },
    ]);
  });

  it("keeps an unclosed code fence as a code block", () => {
    expect(parseMarkdown("```\nconst a = 1;")).toEqual([{ type: "code", code: "const a = 1;" }]);
  });
});

describe("safeHref", () => {
  it("allows only http, https and mailto", () => {
    expect(safeHref("https://example.com")).toBe("https://example.com");
    expect(safeHref(" http://example.com ")).toBe("http://example.com");
    expect(safeHref("mailto:a@b.co")).toBe("mailto:a@b.co");
    expect(safeHref("JavaScript:alert(1)")).toBeNull();
    expect(safeHref("/relative")).toBeNull();
  });
});
