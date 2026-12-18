/**
 * The 20 important cases from TESTS_COVERAGE.md.
 * Test names start with the case number, so results match the table.
 * Input for each case is in tests/cases/<number>-<name>.md.
 */
import { describe, expect, it } from "vitest";
import { alignmentOf, blockText, format, readInput, stripStyles, visibleText } from "./helpers";

function run(file: string) {
  return format(readInput("cases", file));
}

describe("Cleanup", () => {
  it("01 AI intro line is removed", () => {
    const { html } = run("01-ai-intro-line.md");
    expect(visibleText(html)).not.toContain("Sure! Here is your bail petition");
    expect(visibleText(html)).toContain("IN THE COURT OF SESSIONS JUDGE, LAHORE");
  });

  it("02 AI closing line is removed", () => {
    const { html } = run("02-ai-closing-line.md");
    expect(visibleText(html)).not.toContain("Let me know");
    expect(visibleText(html)).toContain("That the petitioner is innocent.");
  });

  it("03 Windows line endings give the same output", () => {
    const input = readInput("cases", "03-windows-line-endings.md");
    const crlf = input.replace(/\r?\n/g, "\r\n");
    const lf = input.replace(/\r\n/g, "\n");
    expect(format(crlf).html).toBe(format(lf).html);
    expect(format(crlf).blocks.map((b) => b.type)).toEqual(["heading", "subheading", "list"]);
  });
});

describe("Titles", () => {
  it("04 court name as # heading is a centered heading", () => {
    const { blocks, html } = run("04-court-name-heading.md");
    expect(blocks[0].type).toBe("heading");
    expect(alignmentOf(html, "IN THE COURT OF SESSIONS JUDGE, LAHORE")).toBe("center");
  });

  it("05 court name as bold line is a centered subheading", () => {
    const { blocks, html } = run("05-court-name-bold.md");
    expect(blocks[0].type).toBe("subheading");
    expect(alignmentOf(html, "IN THE COURT OF SESSIONS JUDGE, LAHORE")).toBe("center");
  });

  it("06 court name in plain CAPS is a centered heading", () => {
    const { blocks, html } = run("06-court-name-plain-caps.md");
    expect(blocks[0].type).toBe("heading");
    expect(alignmentOf(html, "IN THE COURT OF SESSIONS JUDGE, LAHORE")).toBe("center");
  });

  it("07 bold label with colon stays a paragraph", () => {
    const { blocks } = run("07-bold-label-with-colon.md");
    expect(blocks[0].type).toBe("paragraph");
    expect(blockText(blocks[0])).toBe("Facts:");
  });

  it("08 section title is a centered subheading", () => {
    const { blocks, html } = run("08-section-title.md");
    expect(blocks[0].type).toBe("subheading");
    expect(alignmentOf(html, "PRAYER")).toBe("center");
  });

  it("09 case title block keeps 3 lines and VERSUS is centered", () => {
    const { html } = run("09-case-title-block.md");
    const lines = visibleText(html).split("\n").map((l) => l.trim()).filter(Boolean);
    expect(lines).toEqual([
      "Muhammad Ali s/o Ahmed Khan ... Petitioner",
      "VERSUS",
      "The State ... Respondent",
    ]);
    expect(alignmentOf(html, "VERSUS")).toBe("center");
  });
});

describe("Inline text", () => {
  it("10 bold, italic and underline in a sentence are kept", () => {
    const html = stripStyles(run("10-inline-styles.md").html);
    expect(html).toContain("<b>petitioner</b>");
    expect(html).toContain("<i>12-03-2026</i>");
    expect(html).toContain("<u>Section 302</u>");
  });

  it("11 special characters show as text", () => {
    const { html } = run("11-special-characters.md");
    expect(visibleText(html)).toContain("Section 302 & 34 PPC <amended>.");
  });
});

describe("Numbering", () => {
  it("12 numbered paragraphs become a numbered list", () => {
    const { blocks } = run("12-numbered-paragraphs.md");
    expect(blocks).toHaveLength(1);
    const list = blocks[0];
    expect(list.type === "list" && list.ordered && list.items.length).toBe(2);
  });

  it("13 numbering continues at 3 after a paragraph", () => {
    const { blocks, html } = run("13-numbering-continues.md");
    const lists = blocks.filter((b) => b.type === "list");
    expect(lists).toHaveLength(2);
    expect(lists[1].type === "list" && lists[1].start).toBe(3);
    expect(html).toContain('<ol start="3"');
  });

  it("14 sub-points (a), (b) become a nested list", () => {
    const { blocks } = run("14-sub-points-a-b.md");
    const list = blocks[0];
    if (list.type !== "list") throw new Error("first block is not a list");
    expect(blockText({ ...list, items: [list.items[0]] })).toBe("That the FIR was lodged late.");
    expect(list.items[0].children).toHaveLength(1);
    expect(list.items[0].children[0].items).toHaveLength(2);
  });

  it("15 bullet points under a number become a nested bullet list", () => {
    const { blocks } = run("15-bullets-under-number.md");
    const list = blocks[0];
    if (list.type !== "list") throw new Error("first block is not a list");
    expect(list.items).toHaveLength(2);
    expect(list.items[0].children[0].ordered).toBe(false);
    expect(list.items[0].children[0].items).toHaveLength(2);
  });
});

describe("Citations", () => {
  it("16 quoted case law is an indented block", () => {
    const { blocks, html } = run("16-quoted-case-law.md");
    expect(blocks[1].type).toBe("blockquote");
    expect(stripStyles(html)).toContain("<blockquote>");
  });
});

describe("Signature", () => {
  it("17 signature lines stay on separate lines", () => {
    const { html } = run("17-signature-lines.md");
    const lines = visibleText(html).split("\n").map((l) => l.trim()).filter(Boolean);
    expect(lines.slice(-3)).toEqual(["Deponent", "Muhammad Ali", "CNIC: 35202-1234567-1"]);
  });

  it("18 signature block is left-aligned by default", () => {
    const { html } = run("18-signature-left-aligned.md");
    expect(alignmentOf(html, "Deponent")).toBe("left");
    expect(alignmentOf(html, "Muhammad Ali")).toBe("left");
  });

  it("19 signature word inside a sentence is a normal paragraph", () => {
    const { blocks } = run("19-signature-word-in-sentence.md");
    expect(blocks.map((b) => b.type)).toEqual(["paragraph", "paragraph"]);
  });

  it("20 signature line of underscores is kept", () => {
    const { html } = run("20-signature-line.md");
    expect(visibleText(html)).toContain("____________________");
  });
});
