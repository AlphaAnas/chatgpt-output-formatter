import { readFileSync } from "fs";
import { join } from "path";
import { processContent, templates } from "chatgpt_formatter_lib/index";
import type { Block } from "chatgpt_formatter_lib/index";
import { runsToText } from "chatgpt_formatter_lib/utils/ir";

export const TESTS_DIR = __dirname;

/** Reads a file from tests/cases or tests/samples. */
export function readInput(folder: "cases" | "samples", name: string): string {
  return readFileSync(join(TESTS_DIR, folder, name), "utf-8");
}

export interface FormatResult {
  blocks: Block[];
  /** The exact HTML the add-in inserts into Word (affidavit template, default settings). */
  html: string;
}

/** Runs the same steps as the add-in: markdown -> blocks -> affidavit HTML. */
export function format(markdown: string): FormatResult {
  const log = console.log;
  console.log = () => {}; // processContent prints the full AST
  try {
    const blocks: Block[] = processContent(markdown) || [];
    return { blocks, html: templates.affidavitTemplate(blocks) };
  } finally {
    console.log = log;
  }
}

/** Plain text of one block. List items are joined with "\n". */
export function blockText(block: Block): string {
  switch (block.type) {
    case "heading":
    case "subheading":
    case "signature":
    case "paragraph":
      return runsToText(block.runs);
    case "list":
      return block.items.map((item) => runsToText(item.runs)).join("\n");
    case "blockquote":
      return block.blocks.map(blockText).join("\n");
    case "code":
      return block.text;
    default:
      return "";
  }
}

/** HTML without style attributes, so checks can focus on tags and text. */
export function stripStyles(html: string): string {
  return html.replace(/ style="[^"]*"/g, "");
}

/** Visible text of the HTML, as the user sees it in Word. */
export function visibleText(html: string): string {
  return html
    // A newline in HTML source shows as a space, like in Word and browsers.
    .replace(/\s*\n\s*/g, " ")
    .replace(/<br>/g, "\n")
    .replace(/<\/(p|h\d|li|pre|blockquote)>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");
}

/** The text-align value of the first tag that contains `text`. */
export function alignmentOf(html: string, text: string): string | null {
  const escaped = text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`style="[^"]*text-align:(\\w+)[^"]*">(?:<[^>]+>)*${escaped}`).exec(html);
  return match ? match[1] : null;
}
