/**
 * Full legal documents from tests/samples. These check general rules that
 * every document must follow. Each run also writes the formatted HTML to
 * tests/output/<name>.html, so you can open it in a browser and look at it.
 */
import { mkdirSync, readdirSync, writeFileSync } from "fs";
import { join } from "path";
import { describe, expect, it } from "vitest";
import { alignmentOf, blockText, format, readInput, TESTS_DIR, visibleText } from "./helpers";

const OUTPUT_DIR = join(TESTS_DIR, "output");
mkdirSync(OUTPUT_DIR, { recursive: true });

const samples = readdirSync(join(TESTS_DIR, "samples")).filter((f) => f.endsWith(".md"));

function nonEmptyLines(text: string): string[] {
  return text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
}

describe.each(samples)("%s", (file) => {
  const input = readInput("samples", file);
  const { blocks, html } = format(input);
  const text = visibleText(html);

  writeFileSync(
    join(OUTPUT_DIR, file.replace(/\.md$/, ".html")),
    `<!doctype html><meta charset="utf-8"><title>${file}</title>` +
      `<body style="max-width:800px;margin:40px auto;">${html}</body>`
  );

  it("gives formatted output", () => {
    expect(blocks.length).toBeGreaterThan(0);
  });

  it("removes the AI intro line", () => {
    expect(text).not.toContain(nonEmptyLines(input)[0]);
  });

  it("removes the AI closing line", () => {
    const lines = nonEmptyLines(input);
    expect(text).not.toContain(lines[lines.length - 1]);
  });

  it("shows no raw markdown", () => {
    // "__" alone is markdown bold; longer runs ("____") are blanks to fill in.
    expect(text).not.toMatch(/\*\*|(?<!_)__(?!_)|^#{1,6}\s|^>\s|<\/?u>/m);
  });

  it("keeps every numbered paragraph", () => {
    const numbered = nonEmptyLines(input).filter((l) => /^\d+\.\s/.test(l));
    const listItems = blocks.filter((b) => b.type === "list" && b.ordered)
      .reduce((n, b) => n + (b.type === "list" ? b.items.length : 0), 0);
    expect(listItems).toBe(numbered.length);
  });

  it("left-aligns every signature block", () => {
    const signatures = blocks.filter((b) => b.type === "signature").map((b) => blockText(b).split("\n")[0]);
    const notLeft = signatures.filter((line) => alignmentOf(html, line) !== "left");
    expect(notLeft).toEqual([]);
  });
});
