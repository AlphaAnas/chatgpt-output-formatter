import type { Block, Inline, TextRun } from "./ir";
import { cleanRuns, runsToText } from "./ir";
// import fs from "fs"; 


/**
 * Converts Word's own OOXML (from Word.Range.getOoxml() / Word.Body.getOoxml())
 * into the shared Block[] representation.
 *
 * Word Online auto-converts pasted Markdown into real Word paragraph styles
 * (Heading1, numbered/bulleted lists, tables) before the add-in ever sees the
 * text. By the time we read `.text`, that structure (the "#", "1.", etc.) is
 * already gone. OOXML still carries it, so we read the styles directly
 * instead of re-guessing structure from plain text.
 */

const W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";

function childrenNS(el: Element, localName: string): Element[] {
  const out: Element[] = [];
  for (let i = 0; i < el.childNodes.length; i++) {
    const node = el.childNodes[i];
    if (node.nodeType === 1) {
      const child = node as Element;
      if (child.localName === localName && child.namespaceURI === W_NS) {
        out.push(child);
      }
    }
  }
  return out;
}

function firstChildNS(el: Element | null, localName: string): Element | null {
  if (!el) return null;
  const found = childrenNS(el, localName);
  return found.length > 0 ? found[0] : null;
}

function descendantsNS(el: Element | Document, localName: string): Element[] {
  const list = el.getElementsByTagNameNS(W_NS, localName);
  const out: Element[] = [];
  for (let i = 0; i < list.length; i++) out.push(list[i]);
  return out;
}

function attrVal(el: Element | null): string | null {
  if (!el) return null;
  return el.getAttributeNS(W_NS, "val") || el.getAttribute("w:val") || el.getAttribute("val");
}

function ownAttrVal(el: Element, attrLocalName: string): string | null {
  return (
    el.getAttributeNS(W_NS, attrLocalName) ||
    el.getAttribute(`w:${attrLocalName}`) ||
    el.getAttribute(attrLocalName)
  );
}

function collectRunText(node: ChildNode, emit: (chunk: string) => void) {
  if (node.nodeType !== 1) return;
  const el = node as Element;
  if (el.namespaceURI !== W_NS) return;

  switch (el.localName) {
    case "t":
      emit(el.textContent || "");
      return;
    case "tab":
      emit("\t");
      return;
    case "br":
    case "cr":
      emit("\n");
      return;
    case "pPr":
      // Paragraph properties (style, numbering, alignment) are not text.
      return;
    case "delText":
      // Skip tracked-change deletions.
      return;
    default:
      for (let i = 0; i < el.childNodes.length; i++) {
        collectRunText(el.childNodes[i], emit);
      }
  }
}

function paragraphText(p: Element): string {
  let text = "";
  for (let i = 0; i < p.childNodes.length; i++) {
    collectRunText(p.childNodes[i], (chunk) => (text += chunk));
  }
  return text.trim();
}

/** True when a toggle property (<w:b/>, <w:i w:val="1"/>...) is on. */
function isOn(el: Element | null): boolean {
  if (!el) return false;
  const val = attrVal(el);
  return val === null || !/^(0|false|off|none)$/i.test(val);
}

function textRun(text: string, rPr: Element | null): TextRun {
  const run: TextRun = { type: "text", text };
  if (isOn(firstChildNS(rPr, "b"))) run.bold = true;
  if (isOn(firstChildNS(rPr, "i"))) run.italic = true;
  if (isOn(firstChildNS(rPr, "u"))) run.underline = true;
  if (isOn(firstChildNS(rPr, "strike")) || isOn(firstChildNS(rPr, "dstrike"))) run.strike = true;
  return run;
}

/**
 * Reads a paragraph as styled runs. Runs can sit inside hyperlinks,
 * tracked insertions or content controls, so containers are walked too.
 */
function paragraphRuns(p: Element): Inline[] {
  const out: Inline[] = [];
  const walk = (node: ChildNode) => {
    if (node.nodeType !== 1) return;
    const el = node as Element;
    if (el.namespaceURI !== W_NS) return;
    if (el.localName === "pPr" || el.localName === "del") return;
    if (el.localName === "r") {
      const rPr = firstChildNS(el, "rPr");
      for (let i = 0; i < el.childNodes.length; i++) {
        collectRunText(el.childNodes[i], (chunk) => {
          out.push(chunk === "\n" ? { type: "break" } : textRun(chunk, rPr));
        });
      }
      return;
    }
    for (let i = 0; i < el.childNodes.length; i++) walk(el.childNodes[i]);
  };
  for (let i = 0; i < p.childNodes.length; i++) walk(p.childNodes[i]);
  return cleanRuns(out);
}

/**
 * 
 * this function checks the styleId to determine the heading level (1-6)
 */
function headingLevelFromStyle(styleId: string | null): number | null {
  if (!styleId) return null;
  if (/^Title$/i.test(styleId)) return 1;
  const match = /^Heading(\d)/i.exec(styleId);
  if (!match) return null;
  const level = parseInt(match[1], 10);
  return level >= 1 && level <= 6 ? level : null;
}

function getNumId(p: Element): string | null {
  const pPr = firstChildNS(p, "pPr");
  const numPr = firstChildNS(pPr, "numPr");
  return attrVal(firstChildNS(numPr, "numId"));
}

function isRunBold(r: Element): boolean {
  const rPr = firstChildNS(r, "rPr");
  const b = firstChildNS(rPr, "b");
  if (!b) return false;
  const val = attrVal(b);
  return val === null || val === "1" || val.toLowerCase() === "true";
}

/**
 * A paragraph whose ENTIRE content is bold (e.g. "**Prayer**" pasted into
 * Word Online, which keeps it as a single bold run) acts like a section
 * title rather than body text. If it ends in ":" it's a field label
 * ("To:", "Date:") that stays inline with what follows it, so only the
 * colon-less case is treated as a subheading.
 */
function isSignatureText(text: string): boolean {
  const value = text.trim();
  // Matches: "Signature", "Signature:", "Signature,", "Deponent: Ali", "Advocate"
  return /^(?:deponent|signature|signed(?:\s+by)?|sincerely|advocate)\b[\s:,\-]*/i.test(value);
}

function isSectionTitleParagraph(p: Element, text: string): boolean {
  if (!text || text.trim().endsWith(":")) return false;
  const runs = childrenNS(p, "r").filter((r) => paragraphText(r) !== "");
  return runs.length > 0 && runs.every(isRunBold);
}

interface NumberingInfo {
  numFmtByNumId: Map<string, string>;
}

/**
 * Resolves each list's numId -> abstractNumId -> level-0 numFmt, so we can
 * tell a numbered ("decimal") list apart from a bulleted ("bullet") one.
 */
function buildNumberingInfo(doc: Document): NumberingInfo {
  const abstractFmtById = new Map<string, string>();

  for (const abstractNum of descendantsNS(doc, "abstractNum")) {
    const abstractId = ownAttrVal(abstractNum, "abstractNumId");
    const lvl0 = descendantsNS(abstractNum, "lvl").find((l) => ownAttrVal(l, "ilvl") === "0");
    const numFmt = attrVal(firstChildNS(lvl0 || null, "numFmt"));
    if (abstractId && numFmt) abstractFmtById.set(abstractId, numFmt);
  }

  const numFmtByNumId = new Map<string, string>();
  for (const num of descendantsNS(doc, "num")) {
    const numId = ownAttrVal(num, "numId");
    const abstractRef = attrVal(firstChildNS(num, "abstractNumId"));
    if (numId && abstractRef && abstractFmtById.has(abstractRef)) {
      numFmtByNumId.set(numId, abstractFmtById.get(abstractRef)!);
    }
  }

  return { numFmtByNumId };
}

function joinWithSpace(parts: Inline[][]): Inline[] {
  const out: Inline[] = [];
  parts.forEach((runs, i) => {
    if (i > 0) out.push({ type: "text", text: " " });
    out.push(...runs);
  });
  return cleanRuns(out);
}

function tableToBlock(tbl: Element): Block {
  const rows = descendantsNS(tbl, "tr").map((tr) =>
    descendantsNS(tr, "tc").map((tc) =>
      joinWithSpace(descendantsNS(tc, "p").map(paragraphRuns).filter((runs) => runs.length > 0))
    )
  );

  const [headers, ...bodyRows] = rows;
  return { type: "table", headers: headers || [], rows: bodyRows };
}
/**
 * 
 * function to convert MSWORD xml format to a list of blocks i.e. IR representation
 * IR = Intermediate Representation:  a structured representation of the document
 */
export function ooxmlToBlocks(ooxml: string): Block[] {
  const doc = new DOMParser().parseFromString(ooxml, "application/xml");
  // for debugging store parsed xml in a file named test 

  // fs.writeFileSync("test.xml", ooxml);
  const parserError = doc.getElementsByTagName("parsererror")[0];
  if (parserError) {
    throw new Error("Failed to parse Word OOXML: " + parserError.textContent);
  }

  const body = descendantsNS(doc, "body")[0];
  if (!body) return [];

  const numbering = buildNumberingInfo(doc);
  const blocks: Block[] = [];

  let pendingListItems: Inline[][] = [];
  let pendingListOrdered = true;
  let inSignatureSection = false;

  const flushList = () => {
    if (pendingListItems.length > 0) {
      blocks.push({
        type: "list",
        ordered: pendingListOrdered,
        items: pendingListItems.map((runs) => ({ runs, children: [] })),
      });
      pendingListItems = [];
    }
  };

  for (let i = 0; i < body.childNodes.length; i++) {
    const node = body.childNodes[i];
    if (node.nodeType !== 1) continue; // skip if it is not an element
    const el = node as Element;
    if (el.namespaceURI !== W_NS) continue; // skip if it is not a Word element

    if (el.localName === "p") { // paragraph
      const pPr = firstChildNS(el, "pPr");
      const styleId = attrVal(firstChildNS(pPr, "pStyle"));
      const headingLevel = headingLevelFromStyle(styleId); 
      const runs = paragraphRuns(el);
      const text = runsToText(runs).trim();

      if (isSignatureText(text)) {
        flushList();
        inSignatureSection = true;
        blocks.push({ type: "signature", runs });
        continue;
      }

      if (headingLevel) {
        flushList();
        inSignatureSection = false;
        if (text) blocks.push({ type: "heading", level: headingLevel, runs });
        continue;
      }

      const numId = getNumId(el);
      if (numId) {
        if (!text) continue;
        inSignatureSection = false;
        const numFmt = numbering.numFmtByNumId.get(numId);
        const ordered = numFmt ? numFmt !== "bullet" : true;

        if (pendingListItems.length > 0 && ordered !== pendingListOrdered) {
          flushList();
        }
        pendingListOrdered = ordered;
        pendingListItems.push(runs);
        continue;
      }

      flushList();
      if (!text) continue;

      if (inSignatureSection) {
        // Everything following a signature/closing cue (name, address,
        // contact number, the signature line itself, etc.) stays part of
        // the same signature block until a heading/list/table ends it.
        blocks.push({ type: "signature", runs });
      } else if (isSectionTitleParagraph(el, text)) {
        blocks.push({ type: "subheading", runs });
      } else {
        blocks.push({ type: "paragraph", runs });
      }
    } else if (el.localName === "tbl") {
      flushList();
      inSignatureSection = false;
      blocks.push(tableToBlock(el));
    }
  }

  flushList();
  return blocks;
}

/**
 * Quick, cheap check for whether an OOXML fragment carries Word structure
 * (heading styles, numbered/bulleted lists, or tables) worth trusting over
 * re-parsing the plain text as Markdown.
 */
export function ooxmlHasWordStructure(ooxml: string): boolean {
  if (!ooxml) return false;
  return (
    /w:pStyle[^>]*w:val="Heading\d"/i.test(ooxml) ||
    /w:numPr/i.test(ooxml) ||
    /<w:tbl[ >]/i.test(ooxml) ||
    /<w:b\b/i.test(ooxml) ||
    /\b(?:deponent|signature)\b/i.test(ooxml)
  );
}
