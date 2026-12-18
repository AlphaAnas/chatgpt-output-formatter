import type { Block, Inline, ListBlock } from "./ir";
import type { FormatTemplate } from "./templates";

function styleString(entries: Record<string, string>): string {
  return Object.entries(entries).map(([k, v]) => `${k}:${v}`).join("; ");
}

// Text color is set explicitly everywhere below. Without it, Word can
// inherit color from whatever was previously selected (e.g. a leftover
// white/theme color), making inserted text invisible against a white page.
const TEXT_COLOR = "#000000";

function headingStyle(t: FormatTemplate): string {
  return styleString({
    "font-family": `'${t.headingFont}', serif`,
    "font-size": t.headingSize,
    "text-align": t.headingAlign,
    "font-weight": t.headingBold ? "bold" : "normal",
    "margin-bottom": t.headingSpaceAfter,
    color: TEXT_COLOR,
  });
}

function subHeadingStyle(t: FormatTemplate): string {
  return styleString({
    "font-family": `'${t.subHeadingFont}', serif`,
    "font-size": t.subHeadingSize,
    "text-align": t.subHeadingAlign,
    "font-weight": t.subHeadingBold ? "bold" : "normal",
    "margin-bottom": t.subHeadingSpaceAfter,
    color: TEXT_COLOR,
  });
}

function signatureStyle(t: FormatTemplate): string {
  return styleString({
    "font-family": `'${t.signatureFont}', serif`,
    "font-size": t.signatureSize,
    "text-align": t.signatureAlign,
    "font-weight": t.signatureBold ? "bold" : "normal",
    "margin-bottom": t.bodySpaceAfter,
    color: TEXT_COLOR,
  });
}

function paragraphStyle(t: FormatTemplate): string {
  return styleString({
    "font-family": `'${t.bodyFont}', serif`,
    "font-size": t.bodySize,
    "text-align": t.bodyAlign,
    "margin-bottom": t.bodySpaceAfter,
    "line-height": "1.15",
    color: TEXT_COLOR,
  });
}

function listItemStyle(t: FormatTemplate): string {
  return styleString({
    "font-family": `'${t.listFont}', serif`,
    "font-size": t.listSize,
    "text-align": t.bodyAlign,
    "margin-bottom": "3pt",
    color: TEXT_COLOR,
  });
}

function tableCellStyle(t: FormatTemplate): string {
  return styleString({
    "font-family": `'${t.bodyFont}', serif`,
    "font-size": t.bodySize,
    "text-align": t.bodyAlign,
    color: TEXT_COLOR,
  });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Only web and mail links are kept. Other schemes (javascript:, file:) are shown as plain text. */
function safeHref(url: string): string | null {
  return /^(https?:|mailto:)/i.test(url.trim()) ? escapeHtml(url.trim()) : null;
}

const MONO_FONT = "'Courier New', monospace";

function renderRuns(runs: Inline[]): string {
  let out = "";
  for (const run of runs) {
    if (run.type === "break") {
      out += "<br>";
      continue;
    }
    let html = escapeHtml(run.text);
    if (run.code) html = `<span style="font-family:${MONO_FONT}">${html}</span>`;
    if (run.strike) html = `<s>${html}</s>`;
    if (run.underline) html = `<u>${html}</u>`;
    if (run.italic) html = `<i>${html}</i>`;
    if (run.bold) html = `<b>${html}</b>`;
    const href = run.link ? safeHref(run.link) : null;
    if (href) html = `<a href="${href}">${html}</a>`;
    out += html;
  }
  return out;
}

function renderList(block: ListBlock, template: FormatTemplate): string {
  const tag = block.ordered ? "ol" : "ul";
  const style = listItemStyle(template);
  const start = block.ordered && block.start !== undefined ? ` start="${block.start}"` : "";
  const items = block.items
    .map((item) => {
      const nested = item.children.map((child) => renderList(child, template)).join("");
      return `<li style="${style}">${renderRuns(item.runs)}${nested}</li>`;
    })
    .join("");
  return `<${tag}${start} style="padding-left: 20pt;">${items}</${tag}>`;
}

function codeStyle(t: FormatTemplate): string {
  return styleString({
    "font-family": MONO_FONT,
    "font-size": t.bodySize,
    "margin-bottom": t.bodySpaceAfter,
    "white-space": "pre-wrap",
    color: TEXT_COLOR,
  });
}

export function renderHTML(blocks: Block[], template: FormatTemplate): string {
  const out: string[] = [];

  for (const block of blocks) {
    if (block.type === "heading") {
      out.push(`<h${block.level} style="${headingStyle(template)}">${renderRuns(block.runs)}</h${block.level}>`);
    } else if (block.type === "subheading") {
      out.push(`<p style="${subHeadingStyle(template)}">${renderRuns(block.runs)}</p>`);
    } else if (block.type === "signature") {
      out.push(`<p style="${signatureStyle(template)}">${renderRuns(block.runs)}</p>`);
    } else if (block.type === "paragraph") {
      out.push(`<p style="${paragraphStyle(template)}">${renderRuns(block.runs)}</p>`);
    } else if (block.type === "list") {
      out.push(renderList(block, template));
    } else if (block.type === "blockquote") {
      out.push(`<blockquote style="margin: 0 0 0 36pt;">${renderHTML(block.blocks, template)}</blockquote>`);
    } else if (block.type === "code") {
      out.push(`<pre style="${codeStyle(template)}">${escapeHtml(block.text)}</pre>`);
    } else if (block.type === "divider") {
      out.push("<hr>");
    } else if (block.type === "table") {
      const cellStyle = tableCellStyle(template);
      const head = `<tr>${block.headers.map((h) => `<th style="${cellStyle}">${renderRuns(h)}</th>`).join("")}</tr>`;
      const rows = block.rows
        .map((r) => `<tr>${r.map((c) => `<td style="${cellStyle}">${renderRuns(c)}</td>`).join("")}</tr>`)
        .join("");
      out.push(`<table border="1" style="border-collapse:collapse;">${head}${rows}</table>`);
    } else if (block.type === "raw_html") {
      out.push(block.html);
    }
  }

  return out.join("\n");
}
