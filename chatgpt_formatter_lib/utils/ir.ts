import type { Root } from "mdast";

/**
 * One piece of inline text with its formatting. A paragraph is a list of
 * these, so bold/italic/underline inside a sentence is kept, not lost.
 * Soft line breaks from the source stay as "\n" inside `text`.
 */
export interface TextRun {
  type: "text";
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  code?: boolean;
  link?: string;
}

/** A hard line break (markdown "  \n", "\\\n" or <br>). */
export interface BreakRun {
  type: "break";
}

export type Inline = TextRun | BreakRun;

export interface ListItem {
  runs: Inline[];
  /** Lists nested under this item, in order. */
  children: ListBlock[];
}

export interface ListBlock {
  type: "list";
  ordered: boolean;
  /** First number of an ordered list. Markdown restarts at 2, 3... when a list is split by a paragraph. */
  start?: number;
  items: ListItem[];
}

export type Block =
  | { type: "heading"; level: number; runs: Inline[] }
  | { type: "subheading"; runs: Inline[] }
  | { type: "signature"; runs: Inline[] }
  | { type: "paragraph"; runs: Inline[] }
  | ListBlock
  | { type: "blockquote"; blocks: Block[] }
  | { type: "code"; lang?: string; text: string }
  | { type: "divider" }
  | { type: "table"; headers: Inline[][]; rows: Inline[][][] }
  | { type: "raw_html"; html: string };

type InlineStyle = Omit<TextRun, "type" | "text">;

/** Plain text of a run list. Hard breaks become "\n". */
export function runsToText(runs: Inline[]): string {
  let out = "";
  for (const run of runs) out += run.type === "break" ? "\n" : run.text;
  return out;
}

function sameStyle(a: TextRun, b: TextRun): boolean {
  return (
    !!a.bold === !!b.bold &&
    !!a.italic === !!b.italic &&
    !!a.underline === !!b.underline &&
    !!a.strike === !!b.strike &&
    !!a.code === !!b.code &&
    a.link === b.link
  );
}

/**
 * Joins next-to-each-other runs with the same style, drops empty runs and
 * trims whitespace at the start and end of the whole list.
 */
export function cleanRuns(runs: Inline[]): Inline[] {
  const merged: Inline[] = [];
  for (const run of runs) {
    if (run.type === "text" && run.text === "") continue;
    const last = merged[merged.length - 1];
    if (run.type === "text" && last && last.type === "text" && sameStyle(last, run)) {
      merged[merged.length - 1] = { ...last, text: last.text + run.text };
    } else {
      merged.push({ ...run });
    }
  }

  while (merged.length && merged[0].type === "break") merged.shift();
  while (merged.length && merged[merged.length - 1].type === "break") merged.pop();

  const first = merged[0];
  if (first && first.type === "text") first.text = first.text.replace(/^\s+/, "");
  const last = merged[merged.length - 1];
  if (last && last.type === "text") last.text = last.text.replace(/\s+$/, "");

  return merged.filter((r) => r.type === "break" || r.text !== "");
}

function makeRun(text: string, style: InlineStyle): TextRun {
  const run: TextRun = { type: "text", text };
  if (style.bold) run.bold = true;
  if (style.italic) run.italic = true;
  if (style.underline) run.underline = true;
  if (style.strike) run.strike = true;
  if (style.code) run.code = true;
  if (style.link) run.link = style.link;
  return run;
}

/**
 * Walks mdast inline nodes and collects styled runs. Siblings are walked in
 * order with a shared style, so inline HTML pairs like "<u>...</u>" can turn
 * underline on and off across the nodes between them.
 */
function collectInlines(nodes: any[], style: InlineStyle, out: Inline[]): void {
  const local: InlineStyle = { ...style };

  for (const node of nodes) {
    switch (node.type) {
      case "text":
        out.push(makeRun(node.value, local));
        break;
      case "inlineCode":
        out.push(makeRun(node.value, { ...local, code: true }));
        break;
      case "strong":
        collectInlines(node.children, { ...local, bold: true }, out);
        break;
      case "emphasis":
        collectInlines(node.children, { ...local, italic: true }, out);
        break;
      case "delete":
        collectInlines(node.children, { ...local, strike: true }, out);
        break;
      case "link":
        collectInlines(node.children, { ...local, link: node.url }, out);
        break;
      case "break":
        out.push({ type: "break" });
        break;
      case "html": {
        const tag = String(node.value).trim().toLowerCase();
        if (/^<br\s*\/?>$/.test(tag)) out.push({ type: "break" });
        else if (/^<(u|ins)>$/.test(tag)) local.underline = true;
        else if (/^<\/(u|ins)>$/.test(tag)) local.underline = false;
        // Other inline tags are dropped: raw tag text must not show in a legal document.
        break;
      }
      default:
        if (node.children) collectInlines(node.children, local, out);
        else if (typeof node.value === "string") out.push(makeRun(node.value, local));
    }
  }
}

function inlineRuns(node: any): Inline[] {
  const out: Inline[] = [];
  collectInlines(node.children || [], {}, out);
  return cleanRuns(out);
}

function isSignatureText(text: string): boolean {
  const value = text.trim();
  // Matches lines like: "Signature", "Signature:", "Signature,", "Deponent: Ali"
  // Keywords: deponent, signature, signed (by), sincerely, advocate
  return /^(?:deponent|signature|signed(?:\s+by)?|sincerely|advocate)\b[\s:,\-]*/i.test(value);
}

/**
 * A paragraph whose ENTIRE content is a single bold run (e.g. "**Prayer**")
 * acts like a section title rather than body text. If it ends in ":" it's
 * a field label ("**To:**", "**Date:**") that stays inline with what
 * follows it, so only the colon-less case is treated as a subheading.
 */
function isSectionTitleParagraph(node: any, text: string): boolean {
  return (
    node.children &&
    node.children.length === 1 &&
    node.children[0].type === "strong" &&
    !text.trim().endsWith(":")
  );
}

function toListBlock(node: any): ListBlock {
  const block: ListBlock = {
    type: "list",
    ordered: Boolean(node.ordered),
    items: node.children.map(toListItem),
  };
  if (node.ordered && typeof node.start === "number" && node.start !== 1) block.start = node.start;
  return block;
}

/** A list item holds paragraphs and nested lists. Its paragraphs join with a line break. */
function toListItem(item: any): ListItem {
  const runs: Inline[] = [];
  const children: ListBlock[] = [];

  for (const child of item.children || []) {
    if (child.type === "list") {
      children.push(toListBlock(child));
    } else {
      const childRuns = child.type === "code" ? [makeRun(child.value, { code: true })] : inlineRuns(child);
      if (childRuns.length === 0) continue;
      if (runs.length > 0) runs.push({ type: "break" });
      runs.push(...childRuns);
    }
  }

  return { runs: cleanRuns(runs), children };
}

/**
 * Walks top-level mdast children in document order (not a deep visit) -
 * this is what keeps headings/paragraphs/lists in the order they appeared.
 */
export function toIR(ast: Root): Block[] {
  return blocksFrom(ast.children as any[]);
}

function blocksFrom(nodes: any[]): Block[] {
  const blocks: Block[] = [];
  let inSignatureSection = false;

  for (const node of nodes) {
    switch (node.type) {
      case "heading": {
        const runs = inlineRuns(node);
        const text = runsToText(runs);
        inSignatureSection = false;
        if (isSignatureText(text)) {
          inSignatureSection = true;
          blocks.push({ type: "signature", runs });
        } else if (runs.length) {
          blocks.push({ type: "heading", level: node.depth, runs });
        }
        break;
      }

      case "paragraph": {
        const runs = inlineRuns(node);
        const text = runsToText(runs);
        if (!text) break;
        if (isSignatureText(text)) {
          inSignatureSection = true;
          blocks.push({ type: "signature", runs });
        } else if (inSignatureSection) {
          // Everything following a signature/closing cue (name, address,
          // contact number, the signature line itself, etc.) stays part of
          // the same signature block until a heading/list/table ends it.
          blocks.push({ type: "signature", runs });
        } else if (isSectionTitleParagraph(node, text)) {
          blocks.push({ type: "subheading", runs });
        } else {
          blocks.push({ type: "paragraph", runs });
        }
        break;
      }

      case "list":
        inSignatureSection = false;
        blocks.push(toListBlock(node));
        break;

      case "blockquote":
        inSignatureSection = false;
        blocks.push({ type: "blockquote", blocks: blocksFrom(node.children) });
        break;

      case "code": {
        inSignatureSection = false;
        const block: Block = { type: "code", text: node.value };
        if (node.lang) block.lang = node.lang;
        blocks.push(block);
        break;
      }

      case "thematicBreak":
        inSignatureSection = false;
        blocks.push({ type: "divider" });
        break;

      case "table": {
        inSignatureSection = false;
        const [headerRow, ...bodyRows] = node.children;
        blocks.push({
          type: "table",
          headers: headerRow.children.map((cell: any) => inlineRuns(cell)),
          rows: bodyRows.map((row: any) => row.children.map((cell: any) => inlineRuns(cell))),
        });
        break;
      }

      case "html":
        blocks.push({ type: "raw_html", html: node.value });
        break;

      default:
        // definition, footnoteDefinition, yaml, etc. are not shown.
        break;
    }
  }

  return blocks;
}
